import type { FormulaItem, GameTask } from '../../../types/curriculum';
import type { Rng } from '../../../engine/prng';
import { premiseLatex, promptFor, resolveRelation } from '../../../engine/formulaContract';
import { ALL_FORMULAS } from '../../../data/formulas';
import { pickDistractorFormulas, pickDistractorLabels } from '../../../engine/distractors';

const EXTRA_TOKENS = [
  '2',
  '\\frac{1}{2}',
  '-',
  '+',
  '\\pi',
  'R^2',
  't',
  '\\sin\\alpha',
  '\\cos\\alpha',
];

export function buildAssembleTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isCrucible = false,
  isBoss = false,
): GameTask {
  // The correct sequence is exactly the card's result. Nothing is inserted; the premise and
  // connector are shown as the prompt, so they are never assembled from blocks.
  const seq = [...formula.rhsTokens];
  const seqSet = new Set(seq);
  const distractors: string[] = [];

  const neighbors = pickDistractorFormulas(formula, pool, rng, 2);
  for (const n of neighbors) {
    for (const tok of n.rhsTokens) {
      if (!seqSet.has(tok) && !distractors.includes(tok) && distractors.length < 2) {
        distractors.push(tok);
      }
    }
  }
  for (const e of rng.shuffle(EXTRA_TOKENS)) {
    if (!seqSet.has(e) && !distractors.includes(e) && distractors.length < 2) {
      distractors.push(e);
    }
  }

  const allTokens = rng.shuffle([...seq, ...distractors]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: isCrucible ? 'alchemist_crucible' : 'assemble',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      isCrucible
        ? `Додайте компоненти у тигель, щоб синтезувати формулу «${formula.title}»:`
        : premiseLatex(formula)
          ? 'Зберіть праву частину з блоків.'
          : 'Складіть запис із блоків.',
      formula,
    ),
    lhsLatex: premiseLatex(formula),
    conditionLatex: resolveRelation(formula).conditions,
    tokens: allTokens,
    correctSequence: seq,
    orderMatters: !isCrucible,
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 12 : 25,
  };
}

export function buildFindErrorTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  // Every option besides the wrong one must be a true card, so vetted wrong statements are not used.
  const trueOthers = pickDistractorLabels(
    formula,
    pool,
    rng,
    2,
    'latex',
    false,
    ALL_FORMULAS,
    true,
  );
  const options = rng.shuffle([
    { id: 'err', label: formula.wrongLatex, isLatex: true },
    { id: 'ok1', label: formula.latex, isLatex: true },
    ...trueOthers.map((label, i) => ({ id: `ok-d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'find_error',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: Math.min(2.5, Number((formula.difficulty + 0.15).toFixed(2))),
    isBoss,
    title: 'Пошук помилки у формулі',
    questionText: `Знайдіть один хибний запис. Умови нижче стосуються «${formula.title}»; інші записи мають власні умови поруч.`,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'err',
    explanation: `${formula.errorHint} Правильно: ${formula.title}.`,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 12 : 22,
  };
}

export function buildNeutralFormulaQuizTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 3, 'latex', true);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'tower_quiz',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor('Виберіть правильну формулу.', formula),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}
