import type { FormulaItem, GameTask } from '../../../types/curriculum';
import type { Rng } from '../../../engine/prng';
import { premiseLatex, promptFor, resolveRelation } from '../../../engine/formulaContract';
import { cardLabel, pickDistractorLabels } from '../../../engine/distractors';
import { buildAssembleTask, buildFindErrorTask } from '../../classic/engine/exercises';

const WIRE_COLORS = ['#EF4444', '#F59E0B', '#38BDF8', '#10B981'];

/** Formula-backed task modes. Each one asks the player about a single target card. */
export type FormulaMode =
  | 'assemble'
  | 'crucible'
  | 'find_error'
  | 'terminal_patch'
  | 'sapper_wire'
  | 'treasure_quiz'
  | 'tower_quiz'
  | 'bureau_evidence'
  | 'alchemist_valve';

function buildTerminalPatchTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const correctRhs = cardLabel(formula, 'rhs');
  const distractors = pickDistractorLabels(formula, pool, rng, 3, 'rhs', true);
  const options = rng.shuffle([
    { id: 'correct', label: correctRhs, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);
  const premise = premiseLatex(formula);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'terminal_patch',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      `Отримайте root-ключ вузла — оберіть правильний фрагмент для «${formula.title}»:`,
      formula,
    ),
    lhsLatex: `${premise ? `${premise} ` : ''}\\;\\text{[ ??? ]}`,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildSapperWireTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 2, 'latex', true);
  const rawOptions = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  const options = rawOptions.map((opt, i) => ({
    ...opt,
    wireColor: WIRE_COLORS[i % WIRE_COLORS.length],
  }));

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'sapper_wire',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      `Розблокуйте кришку модуля бомби — оберіть правильну формулу «${formula.title}»:`,
      formula,
    ),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: `${formula.errorHint} ${formula.intuition}`,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildChoiceTask(
  world: 'treasure' | 'tower',
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 2, 'latex', true);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: world === 'treasure' ? 'treasure_quiz' : 'tower_quiz',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      world === 'treasure'
        ? `Відкрийте скарбницю! Оберіть точну формулу «${formula.title}», щоб запустити потік скарбів:`
        : `Отримайте будівельні блоки! Оберіть точну формулу «${formula.title}», щоб підняти Вежу:`,
      formula,
    ),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildBureauEvidenceTask(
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
    kind: 'bureau_evidence',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: `Справа: ${formula.title}`,
    questionText: promptFor(formula.detectiveClue, formula),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 20,
  };
}

function buildAlchemistValveTask(
  formula: FormulaItem,
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const prop = formula.proportionality;
  if (!prop) throw new Error(`Formula ${formula.id} has no proportionality rule`);
  const options = rng.shuffle([
    { id: 'correct', label: prop.correctOutcome, isLatex: false },
    ...prop.distractors.map((d, i) => ({ id: `d-${i}`, label: d, isLatex: false })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'alchemist_valve',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: Math.min(2.5, Number((formula.difficulty + 0.25).toFixed(2))),
    isBoss,
    title: `Контроль тиску: ${formula.title}`,
    questionText: `Якщо параметр ${prop.changeLabel}, що станеться з результатом у формулі?`,
    formulaLatex: formula.latex,
    valveVariable: prop.variableLatex,
    valveChange: prop.changeLabel,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: prop.explanation,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 20,
  };
}

/**
 * Builds one formula-backed task. Choice modes use answer-family and text-key eligibility;
 * these safeguards do not prove every candidate is scientifically exclusive.
 */
export function buildFormulaTask(
  mode: FormulaMode,
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  switch (mode) {
    case 'assemble':
      return buildAssembleTask(formula, pool, rng, idx, false, isBoss);
    case 'crucible':
      return buildAssembleTask(formula, pool, rng, idx, true, isBoss);
    case 'find_error':
      return buildFindErrorTask(formula, pool, rng, idx, isBoss);
    case 'terminal_patch':
      return buildTerminalPatchTask(formula, pool, rng, idx, isBoss);
    case 'sapper_wire':
      return buildSapperWireTask(formula, pool, rng, idx, isBoss);
    case 'treasure_quiz':
      return buildChoiceTask('treasure', formula, pool, rng, idx, isBoss);
    case 'tower_quiz':
      return buildChoiceTask('tower', formula, pool, rng, idx, isBoss);
    case 'bureau_evidence':
      return buildBureauEvidenceTask(formula, pool, rng, idx, isBoss);
    case 'alchemist_valve':
      return buildAlchemistValveTask(formula, rng, idx, isBoss);
  }
}
