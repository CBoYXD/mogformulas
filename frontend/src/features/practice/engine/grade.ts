import { answerKey } from '../../../engine/formulaContract';
import type { Evidence } from '../../memory/engine/mastery';
import type { FormulaItem } from '../../../types/curriculum';
import type { PracticeMode } from '../types';
import { assembled, correctBlocks } from './blocks';
import { getStudyCard } from '../../../data/curatedCatalog';
import { knownAlternative, titleOf } from './neighbours';
import type { PairBoard } from './pairs';
import type { PracticeTask } from './tasks';

export type Submission =
  | { type: 'blocks'; selected: number[] }
  | { type: 'truth'; selected: boolean | null }
  | { type: 'choice'; index: number }
  | { type: 'pairs'; board: PairBoard };

export interface Attempt {
  card: FormulaItem;
  correct: boolean;
  answer: string;
  expected: string;
  question: string;
  promptLatex?: string;
  explanation: string;
  mode: PracticeMode;
  ms: number;
  evidence: Evidence;
}

function explain(card: FormulaItem, correct: boolean, confusion?: FormulaItem, authored = false) {
  if (!correct && authored) return card.errorHint || card.intuition;
  if (!correct && confusion) return 'Ви обрали «' + titleOf(confusion) + '». ' + card.intuition;
  return card.intuition;
}

/** A malformed or incomplete submission never becomes a failed review. */
export function grade(
  task: PracticeTask,
  input: Submission,
  ms: number,
  hinted: boolean,
): Attempt[] | undefined {
  const { mode } = task;
  if (task.mode === 'pairs') {
    if (input.type !== 'pairs') return;
    const { links, intervals } = input.board;
    if (
      links.length !== task.names.length ||
      intervals.length !== links.length ||
      intervals.some((value) => !Number.isFinite(value) || value < 0) ||
      new Set(links).size !== links.length ||
      links.some((i) => !Number.isInteger(i) || !task.expressions[i])
    )
      return;
    return task.names.map((card, i) => {
      const chosen = task.expressions[links[i]];
      const correct = chosen.id === card.id;
      return {
        mode,
        card,
        correct,
        question: titleOf(card),
        answer: chosen.latex,
        expected: card.latex,
        ms: intervals[i],
        explanation: explain(card, correct, chosen),
        evidence: correct ? {} : { confusedWith: chosen.id },
      };
    });
  }
  const { card } = task;
  const base = { mode, card, ms, question: titleOf(card) };
  if (task.mode === 'truth') {
    if (input.type !== 'truth') return;
    const expired = task.limitMs > 0 && ms >= task.limitMs;
    if (input.selected === null && !expired) return;
    const correct = !expired && input.selected === task.genuine;
    const other =
      !expired && !task.genuine && !correct ? knownAlternative(card, task.shown) : undefined;
    return [
      {
        ...base,
        correct,
        ms: expired ? task.limitMs : ms,
        answer: expired ? 'Час вичерпано' : input.selected ? 'Правда' : 'Фейк',
        expected: task.genuine ? 'Правда' : 'Фейк',
        promptLatex: task.shown,
        explanation: task.genuine ? card.intuition : card.errorHint,
        evidence: other ? { confusedWith: other.id } : {},
      },
    ];
  }
  if (task.mode === 'builder' || task.mode === 'missing') {
    if (input.type !== 'blocks') return;
    const parts = assembled(task, input.selected);
    if (!parts) return;
    const correct = correctBlocks(task, parts);
    const answer = parts.join(' ');
    const other = correct ? undefined : knownAlternative(card, answer);
    return [
      {
        ...base,
        correct,
        answer,
        expected: card.latex,
        explanation: explain(
          card,
          correct,
          other,
          answerKey(answer) === answerKey(card.wrongLatex),
        ),
        evidence: { hinted, confusedWith: other?.id },
      },
    ];
  }
  if (!('options' in task) || input.type !== 'choice' || !Number.isInteger(input.index)) return;
  const chosen = task.options[input.index];
  if (!chosen) return;
  const correct = input.index === task.correct;
  const other = !correct ? getStudyCard(chosen.formulaId) : undefined;
  return [
    {
      ...base,
      correct,
      answer: chosen.value,
      expected: task.options[task.correct].value,
      question: task.question,
      promptLatex: mode === 'reverse' ? card.latex : undefined,
      explanation: task.contrast ?? explain(card, correct, other, chosen.value === card.wrongLatex),
      evidence: other ? { confusedWith: other.id } : {},
    },
  ];
}
