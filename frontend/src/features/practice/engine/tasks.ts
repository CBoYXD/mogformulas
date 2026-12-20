import { frequentMistakes } from '../../memory/engine/mastery';
import { STUDY_CARDS, studyCardsByTopic, getStudyCard } from '../../../data/curatedCatalog';
import { TOPICS } from '../../../data/topics';
import type { FormulaItem, SrsMap } from '../../../types/curriculum';
import { createRng, type Rng } from '../../../engine/prng';
import type { PracticeMode } from '../types';
import { makeBlocks, type BlockTask } from './blocks';
import { conditionPrompts } from './conditions';
import { contrastFor } from './contrasts';
import { canMatch, distinctCards, knownAlternative, neighbours, titleOf } from './neighbours';

export interface PracticeSettings {
  topicId: string;
  count: number;
  holes: 1 | 2;
  previewMs: number;
  truthMs: number;
}

export const STUDY_TOPICS = TOPICS.filter((topic) => studyCardsByTopic(topic.id).length > 0);

export function initialSettings(
  mode: PracticeMode,
  topicId?: string,
  formulaId?: string,
): PracticeSettings {
  const selected = getStudyCard(formulaId)?.topicId ?? topicId;
  return {
    topicId:
      selected && studyCardsByTopic(selected).length
        ? selected
        : mode === 'marathon'
          ? 'alg-trig-adv'
          : '',
    count: mode === 'pairs' ? 4 : 6,
    holes: 1,
    previewMs: 4000,
    truthMs: 10000,
  };
}

export function poolFor(
  topicId: string,
  mine: readonly string[],
  srs: SrsMap,
): readonly FormulaItem[] {
  if (topicId === 'mine') return STUDY_CARDS.filter((c) => mine.includes(c.topicId));
  if (topicId === 'weak') return STUDY_CARDS.filter((c) => srs[c.id]?.wrongCount > 0);
  if (topicId === 'math' || topicId === 'physics')
    return STUDY_CARDS.filter((c) => c.subject === topicId);
  return topicId ? studyCardsByTopic(topicId) : STUDY_CARDS;
}

interface Option {
  value: string;
  formulaId?: string;
}

export interface ChoiceTask {
  mode: 'reverse' | 'twins' | 'marathon';
  card: FormulaItem;
  options: Option[];
  correct: number;
  question: string;
  variant: 'name' | 'purpose' | 'condition' | 'formula';
  contrast?: string;
  personal?: boolean;
}

export interface PairTask {
  mode: 'pairs';
  names: FormulaItem[];
  expressions: FormulaItem[];
}

export interface TruthTask {
  mode: 'truth';
  card: FormulaItem;
  shown: string;
  genuine: boolean;
  limitMs: number;
}

export interface BuildTask extends BlockTask {
  mode: 'builder' | 'missing';
  card: FormulaItem;
  previewMs: number;
}

export type PracticeTask = ChoiceTask | PairTask | TruthTask | BuildTask;

function options(labels: Option[], rng: Rng) {
  const ordered = rng.shuffle(labels);
  return { options: ordered, correct: ordered.indexOf(labels[0]) };
}

function reverseTask(card: FormulaItem, others: FormulaItem[], rng: Rng): ChoiceTask {
  const prompt = conditionPrompts[card.id];
  if (prompt && rng.next() < 0.6)
    return {
      mode: 'reverse',
      card,
      variant: 'condition',
      question: prompt.question,
      ...options(
        prompt.answers.map((value) => ({ value })),
        rng,
      ),
    };
  const group = [card, ...others];
  const clues = group.map((c) => c.detectiveClue);
  const purpose = rng.next() < 0.45 && clues.every(Boolean) && new Set(clues).size === group.length;
  return {
    mode: 'reverse',
    card,
    variant: purpose ? 'purpose' : 'name',
    question: purpose ? 'Який опис відповідає цьому запису?' : 'Як називається ця формула?',
    ...options(
      group.map((c) => ({ value: purpose ? c.detectiveClue : titleOf(c), formulaId: c.id })),
      rng,
    ),
  };
}

export function makeTask(
  mode: Exclude<PracticeMode, 'pairs'>,
  card: FormulaItem,
  settings: PracticeSettings,
  rng: Rng,
  srs: SrsMap,
  genuine = true,
): Exclude<PracticeTask, PairTask> {
  if (mode === 'truth')
    return {
      mode,
      card,
      genuine,
      shown: genuine ? card.latex : card.wrongLatex,
      limitMs: settings.truthMs,
    };
  const errors = frequentMistakes(srs[card.id]);
  const ranked = neighbours(card, rng, errors, mode === 'twins');
  const best = ranked[0];
  const nearby = ranked.map((n) => n.card);
  if (mode === 'builder' || mode === 'missing')
    return {
      mode,
      card,
      previewMs: mode === 'missing' ? settings.previewMs : 0,
      ...makeBlocks(
        card,
        mode,
        settings.holes,
        rng,
        errors.map((m) => m.answer),
        nearby.slice(0, 4),
      ),
    };
  if (mode === 'reverse') return reverseTask(card, distinctCards(nearby, 3), rng);

  const right = { value: card.latex, formulaId: card.id };
  if (mode === 'twins')
    return {
      mode,
      card,
      variant: 'formula',
      question: titleOf(card),
      contrast: contrastFor(card, best.card),
      personal: best.personal,
      ...options([right, { value: best.card.latex, formulaId: best.card.id }], rng),
    };
  const authored = {
    value: card.wrongLatex,
    formulaId: knownAlternative(card, card.wrongLatex)?.id,
  };
  const rest = distinctCards(nearby, 2).map((c) => ({ value: c.latex, formulaId: c.id }));
  return {
    mode,
    card,
    variant: 'formula',
    question: titleOf(card),
    ...options([right, authored, ...rest], rng),
  };
}

/** A small mistakes list may contain several valid aliases of a single fact.
 * Find the largest playable board, even if its first card conflicts with all others. */
export function pairCards(cards: readonly FormulaItem[], count: number) {
  const max = Math.min(4, count, cards.length);
  let best: FormulaItem[] = [];
  function visit(chosen: FormulaItem[], start: number) {
    if (chosen.length > best.length) best = chosen;
    if (best.length >= max) return;
    for (let i = start; i < cards.length && chosen.length + cards.length - i > best.length; i++) {
      const candidate = cards[i];
      if (chosen.every((card) => canMatch(card, candidate))) visit([...chosen, candidate], i + 1);
      if (best.length >= max) break;
    }
  }
  visit([], 0);
  return best;
}

export function makePairs(cards: readonly FormulaItem[], count: number, rng: Rng): PairTask {
  const names = pairCards(cards, count);
  const expressions = rng.shuffle(names);
  if (expressions.length > 1 && expressions.every((c, i) => c === names[i]))
    expressions.push(expressions.shift()!);
  return { mode: 'pairs', names, expressions };
}

export interface SessionPlan {
  mode: PracticeMode;
  tasks: PracticeTask[];
  total: number;
  topicId?: string;
}

export function createPlan(
  mode: PracticeMode,
  settings: PracticeSettings,
  seed: number,
  srs: SrsMap,
  mine: readonly string[],
  formulaId?: string,
): SessionPlan | undefined {
  const focus = getStudyCard(formulaId);
  const topic = focus?.topicId ?? settings.topicId;
  if (mode === 'marathon' && !studyCardsByTopic(topic).length) return;
  const rng = createRng(seed);
  const pool = rng.shuffle(poolFor(topic, mine, srs));
  if (!pool.length) return;
  if (mode === 'twins') {
    const weight = (f: FormulaItem) =>
      frequentMistakes(srs[f.id]).reduce((sum, m) => sum + m.count, 0);
    pool.sort((a, b) => weight(b) - weight(a));
  }
  if (focus) {
    pool.splice(pool.indexOf(focus), 1);
    pool.unshift(focus);
  }
  const total =
    mode === 'marathon'
      ? pool.length
      : focus && mode !== 'pairs'
        ? 1
        : Math.min(pool.length, settings.count);
  if (mode === 'pairs') {
    const board = makePairs(pool, total, rng);
    if (board.names.length < 2) return;
    return { mode, tasks: [board], total: board.names.length, topicId: sharedTopic(board.names) };
  }
  const cards = pool.slice(0, total);
  // Alternate the extra statement in odd decks, including a one-card revision.
  const trueCount = Math.floor((total + rng.int(0, 1)) / 2);
  const sequence = rng.shuffle(cards.map((_, i) => i < trueCount));
  const taskSettings = focus && mode === 'missing' ? { ...settings, previewMs: 0 } : settings;
  const tasks = cards.map((card, i) => makeTask(mode, card, taskSettings, rng, srs, sequence[i]));
  return { mode, tasks, total, topicId: sharedTopic(cards) };
}

function sharedTopic(cards: FormulaItem[]) {
  return cards.every((c) => c.topicId === cards[0].topicId) ? cards[0].topicId : undefined;
}
