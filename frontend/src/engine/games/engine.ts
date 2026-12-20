import { frequentMistakes } from '../../features/memory/engine/mastery';
import { CORE_FORMULAS } from '../../data/curatedCatalog';
import { premiseLatex, resolveRelation } from '../formulaContract';
import { createRng } from '../prng';
import { pickDistractorLabels } from '../distractors';
import type { FormulaItem, ModeDifficulty, SrsMap } from '../../types/curriculum';
import { DAILY_LENGTH, type DailyResult, type BestScore } from './rewards';

export type QuizMode = 'blitz' | 'survival' | 'treasure' | 'daily';
export type GameMode = QuizMode | 'reactor' | 'lab' | 'classic';
export type { RecordReview as RecordAttempt } from '../progress/review';

export const LEVELS = { easy: 'Легко', medium: 'Звичайно', hard: 'Складно' };
export const BLITZ_MS = 60_000;
export type Upgrade = 'life' | 'half' | 'freeze' | 'double';
export const upgrades: Record<Upgrade, string> = {
  life: 'Відновити одне життя',
  half: 'Два варіанти в наступному завданні',
  freeze: 'Наступне завдання без таймера',
  double: 'Подвоїти бали за наступну відповідь',
};

export function dayKey(now: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Kyiv',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}

export function shareDaily(day: DailyResult): string {
  const dots = day.marks.map((hit) => (hit ? '🟩' : '⬛'));
  return [
    'mogformulas · ' + day.date.split('-').reverse().join('.'),
    'Виклик дня · ' + day.correct + '/' + DAILY_LENGTH,
    dots.slice(0, 5).join(''),
    dots.slice(5).join(''),
  ].join('\n');
}

// Keep a stable order even when the catalogue is reorganized in the source files.
export function dailyDeck(date: string): FormulaItem[] {
  const rng = createRng(Number(date.replaceAll('-', '')));
  const draw = (subject: string) =>
    rng
      .shuffle(
        CORE_FORMULAS.filter((card) => card.subject === subject).sort((a, b) =>
          a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
        ),
      )
      .slice(0, DAILY_LENGTH / 2);
  return rng.shuffle([...draw('math'), ...draw('physics')]);
}

export function levelPool(cards: FormulaItem[], level: ModeDifficulty): FormulaItem[] {
  if (level === 'medium') return cards;
  const sorted = [...cards].sort((a, b) => a.difficulty - b.difficulty);
  const amount = Math.max(5, Math.ceil(sorted.length / 2));
  return level === 'easy' ? sorted.slice(0, amount) : sorted.slice(-amount);
}

// Each loop draws a permutation of the pool, so narrow selections can run indefinitely.
export function drawCard(
  cards: FormulaItem[],
  seed: number,
  index: number,
  mode: QuizMode,
): FormulaItem {
  if (mode === 'daily') return cards[index];
  if (mode === 'survival') {
    // Earlier floors are gentler. Each tenth task takes a difficult card from that floor.
    const zone = Math.floor(index / 10);
    const ordered = [...cards].sort((a, b) => a.difficulty - b.difficulty);
    const min = Math.floor(Math.min(0.65, zone * 0.12) * cards.length);
    const span = Math.max(10, Math.ceil(cards.length * 0.45));
    const choices = ordered.slice(Math.min(min, Math.max(0, cards.length - span)), min + span);
    const draw = createRng(seed + zone)
      .shuffle(choices)
      .slice(0, 10);
    const hardest = draw.reduce((best, f) => (f.difficulty > best.difficulty ? f : best));
    const last = 9 % draw.length;
    const at = draw.indexOf(hardest);
    [draw[at], draw[last]] = [draw[last], draw[at]];
    return draw[(index % 10) % draw.length];
  }
  const round = Math.floor(index / cards.length);
  return createRng(seed + round).shuffle(cards)[index % cards.length];
}

export interface QuizCard {
  formula: FormulaItem;
  premise?: string;
  conditions?: string;
  options: string[];
  correct: string;
  title: string;
}

/** A card's error hint describes its authored false equation, never an unrelated choice. */
export function answerExplanation(card: QuizCard, answer?: string): string {
  const { formula, premise, correct } = card;
  if (!answer || answer === correct) return formula.intuition;
  if (!premise && answer === formula.wrongLatex) {
    return [...new Set([formula.errorHint, formula.intuition])].filter(Boolean).join(' ');
  }
  const matches = CORE_FORMULAS.filter(
    (f) => (premise ? f.rhsTokens.join(' ') : f.latex) === answer,
  );
  if (matches.length !== 1) return formula.intuition;
  return (
    (premise ? 'Цей вираз є у формулі «' : 'Ви вибрали формулу «') +
    matches[0].title +
    '». ' +
    formula.intuition
  );
}

export function quizCard(
  cards: FormulaItem[],
  seed: number,
  index: number,
  mode: QuizMode,
  half = false,
  // A finite deck can select its own target and still use the full pool for distractors.
  formula = drawCard(cards, seed, index, mode),
  history?: SrsMap,
): QuizCard {
  const rng = createRng(seed ^ Math.imul(index + 1, 0x9e3779b1));
  const premise =
    mode === 'treasure' || (mode === 'daily' && index % 2) ? undefined : premiseLatex(formula);
  const correct = premise ? formula.rhsTokens.join(' ') : formula.latex;
  const wrong = pickDistractorLabels(
    formula,
    cards,
    rng,
    premise ? 3 : 2,
    premise ? 'rhs' : 'latex',
    true,
    CORE_FORMULAS,
    false,
    // Keep the daily challenge identical across accounts. Mix in fresh alternatives on every fourth draw.
    history && mode !== 'daily' && (seed + index) % 4 !== 0
      ? frequentMistakes(history[formula.id]).map((mistake) => mistake.answer)
      : [],
  );
  if (!premise) wrong.unshift(formula.wrongLatex);
  return {
    formula,
    premise,
    correct,
    conditions: resolveRelation(formula).conditions,
    options: rng.shuffle([correct, ...wrong.slice(0, half ? 1 : 3)]),
    title: [formula.title, formula.answerScope].filter(Boolean).join(' '),
  };
}

export function survivalMs(level: ModeDifficulty, index: number): number {
  const start = { easy: 40, medium: 30, hard: 20 }[level];
  return Math.max(8, start - Math.floor(index / 5) * 2) * 1000;
}

export function points(mode: QuizMode, streak: number, index: number, double = false) {
  if (streak < 1 || mode === 'treasure') return 0;
  if (mode === 'daily') return 1;
  if (mode === 'blitz') return 100 + Math.min(streak - 1, 8) * 25;
  const boss = index % 10 === 9;
  return (boss ? 300 : 100) * (double ? 2 : 1);
}

const forms = {
  reactor: ['модуль', 'модулі', 'модулів'],
  lab: ['влучання поспіль', 'влучання поспіль', 'влучань поспіль'],
  points: ['бал', 'бали', 'балів'],
};
const plurals = new Intl.PluralRules('uk-UA');
export function scoreLabel(mode: BestScore, amount: number) {
  const form = plurals.select(amount);
  const words = mode === 'lab' || mode === 'reactor' ? forms[mode] : forms.points;
  return amount + ' ' + words[form === 'one' ? 0 : form === 'few' ? 1 : 2];
}
