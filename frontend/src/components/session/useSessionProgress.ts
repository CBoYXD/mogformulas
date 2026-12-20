import { useState } from 'react';
import type { GameTask } from '../../types/curriculum';

/** Untimed study only records the result of the first answer on each card. */
export function useSessionProgress(tasks: GameTask[]) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const errors = [
    ...new Set(
      answers.flatMap((correct, i) => {
        const id = tasks[i].formulaId;
        return !correct && id ? [id] : [];
      }),
    ),
  ];
  return {
    index,
    answers,
    errors,
    correctCount: answers.filter(Boolean).length,
    finished: index >= tasks.length,
    recordAnswer: (correct: boolean) =>
      setAnswers((prev) => (prev.length === index ? [...prev, correct] : prev)),
    advance: () => {
      if (answers.length === index + 1) setIndex(index + 1);
    },
  };
}
