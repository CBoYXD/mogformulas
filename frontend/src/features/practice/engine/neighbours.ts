import {
  STUDY_CARDS,
  STUDY_CARD_MAP,
  studyCardsByTopic,
  getStudyCard,
} from '../../../data/curatedCatalog';
import { answerKey, isDistractorCandidate, sameAnswer } from '../../../engine/formulaContract';
import type { Rng } from '../../../engine/prng';
import type { FormulaItem } from '../../../types/curriculum';
import type { Confusion } from '../../memory/engine/mastery';
import { contrastFor } from './contrasts';

export function titleOf(formula: FormulaItem) {
  // These two statements have the same heading in the book.
  if (formula.id === 'p-emw-5') return formula.title + ' · сума енергій';
  if (formula.id === 'p-emw-8') return formula.title + ' · максимуми енергій';
  return formula.title;
}

const expressions = new Map<string, FormulaItem[]>();
const previousChoices = new Map<string, FormulaItem | null>();
for (const card of STUDY_CARDS) {
  const key = answerKey(card.latex);
  if (!expressions.has(key)) expressions.set(key, []);
  expressions.get(key)!.push(card);
  // Older reviews may store just a right-hand side or a title without an id.
  // Ambiguous strings cannot establish which neighbour the learner chose.
  for (const text of [card.rhsTokens.join(' '), titleOf(card), card.detectiveClue]) {
    const label = answerKey(text);
    if (!previousChoices.has(label)) previousChoices.set(label, card);
    else if (previousChoices.get(label) !== card) previousChoices.set(label, null);
  }
}

export function knownAlternative(card: FormulaItem, answer: string) {
  const matches = expressions.get(answerKey(answer));
  if (matches?.length === 1 && !sameAnswer(card, matches[0])) return matches[0];
}

/** Pairs need a one-to-one mapping. Two statements of the same fact, two titles
 * for one answer and partially overlapping cards cannot be matched unambiguously. */
export function canMatch(a: FormulaItem, b: FormulaItem) {
  return titleOf(a) !== titleOf(b) && isDistractorCandidate(a, b) && isDistractorCandidate(b, a);
}

function features(f: FormulaItem) {
  const text = answerKey(f.latex);
  const grams = new Set<string>();
  for (let i = 0; i + 2 < text.length; i++) grams.add(text.slice(i, i + 3));
  const words = new Set(
    titleOf(f)
      .toLowerCase()
      .match(/[\p{L}\d]+/gu) ?? [],
  );
  return { grams, words };
}

const signatures = new Map(STUDY_CARDS.map((card) => [card.id, features(card)]));

function similarity(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const piece of a) if (b.has(piece)) shared++;
  return (2 * shared) / Math.max(1, a.size + b.size);
}

/** Personal history can raise the rank of a legitimate neighbour. It cannot
 * supply a new option or override any catalogue equivalence restriction. */
export function neighbours(
  target: FormulaItem,
  rng: Rng,
  mistakes: readonly Confusion[] = [],
  twins = false,
) {
  const preference = new Map<string, number>();
  for (const mistake of mistakes) {
    const candidate =
      getStudyCard(mistake.formulaId) ??
      knownAlternative(target, mistake.answer) ??
      previousChoices.get(answerKey(mistake.answer));
    if (candidate && !preference.has(candidate.id)) preference.set(candidate.id, mistake.count);
  }
  const otherTopics = Array.from(preference.keys())
    .map((id) => STUDY_CARD_MAP[id])
    .filter((f) => f.topicId !== target.topicId);
  const signature = signatures.get(target.id)!;
  const authoredContrast = twins ? knownAlternative(target, target.wrongLatex) : undefined;
  const allowed = (c: FormulaItem) =>
    canMatch(target, c) || c.id === authoredContrast?.id || (twins && !!contrastFor(target, c));
  const local = [...studyCardsByTopic(target.topicId), ...otherTopics].filter(allowed);
  const pool =
    local.length >= 3
      ? local
      : STUDY_CARDS.filter((c) => c.subject === target.subject && allowed(c));
  return rng
    .shuffle(pool)
    .map((card) => {
      const near = signatures.get(card.id)!;
      const frequency = preference.get(card.id) || 0;
      const score =
        (frequency ? 10 + frequency : 0) +
        (twins && contrastFor(target, card) ? 5 : card.id === authoredContrast?.id ? 4 : 0) +
        (card.topicId === target.topicId ? 1 : 0) +
        2 * similarity(signature.grams, near.grams) +
        similarity(signature.words, near.words);
      return { card, score, personal: frequency > 0 };
    })
    .sort((a, b) => b.score - a.score);
}

/** Keep aliases out of multiple-choice questions even when two distractors
 * would otherwise be valid individually. */
export function distinctCards(pool: readonly FormulaItem[], count: number) {
  const result: FormulaItem[] = [];
  for (const card of pool) {
    if (result.every((other) => canMatch(card, other))) result.push(card);
    if (result.length === count) break;
  }
  return result;
}
