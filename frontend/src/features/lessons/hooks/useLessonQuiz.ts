import { usePageShortcut } from '../../../hooks/usePageShortcut';
import { useRef, useState } from 'react';
import { FORMULA_MAP } from '../../../data/formulas';
import { createRng } from '../../../engine/prng';
import type { AskHandler, Lesson, ReviewHandler } from '../../../data/courses/model';
import { assess, displayedAnswer, isCorrect } from '../engine/quiz';

export interface QuizInputs {
  lesson: Pick<Lesson, 'title' | 'quiz'>;
  onComplete: (withoutHelp: boolean) => void;
  onReview?: ReviewHandler;
  onAsk: AskHandler;
}

export function useLessonQuiz({ lesson, onReview, onComplete, onAsk }: QuizInputs) {
  const [index, setIndex] = useState(0);
  const [seed, setSeed] = useState(() => Date.now());
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string>();
  const [hint, setHint] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [solved, setSolved] = useState(false);
  const [independent, setIndependent] = useState(0);
  const start = useRef(seed);
  const title = useRef<HTMLHeadingElement>(null);
  const q = lesson.quiz[index];
  const correct = picked !== undefined && isCorrect(q, picked);
  const count = lesson.quiz.length;
  const last = index === count - 1;
  const options = q.options ? createRng(seed + index).shuffle(q.options) : null;
  const focus = () =>
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'nearest' });
    });

  const clear = (i: number) => {
    setIndex(i);
    setHint(false);
    setSolved(false);
    setInvalid(false);
    setTyped('');
    setPicked(undefined);
    start.current = Date.now();
    focus();
  };

  function answer(value: string) {
    const outcome = assess(q, { picked, hint, independent }, value);
    if (outcome.status === 'locked') return;
    setInvalid(outcome.status === 'invalid');
    if (outcome.status === 'invalid') return;
    if (outcome.first && q.formulaId && FORMULA_MAP[q.formulaId]) {
      onReview?.(
        q.formulaId,
        outcome.correct,
        Math.max(0, Date.now() - start.current),
        value,
        displayedAnswer(q),
        q.prompt,
        q.explanation,
        q.math,
        hint,
      );
    }
    setPicked(value);
    setIndependent(outcome.independent);
    if (outcome.correct && last) onComplete(outcome.independent === count);
  }

  usePageShortcut((key) => {
    if (correct || !options || !/^[1-9]$/.test(key)) return false;
    const value = options[Number(key) - 1];
    if (value === undefined) return false;
    answer(value);
    return true;
  });

  const ask = () => {
    setHint(true);
    onAsk(
      [
        'Урок «' + lesson.title + '».',
        q.prompt,
        q.math,
        picked !== undefined ? 'Моя відповідь: ' + picked + '.' : '',
        correct
          ? 'Поясни, чому цей розв’язок правильний.'
          : 'Постав навідне запитання, щоб я самостійно виправив крок. Не показуй готову відповідь.',
      ]
        .filter(Boolean)
        .join(' '),
      q.formulaId,
    );
  };

  function retry() {
    setIndependent(0);
    setSeed(Date.now());
    clear(0);
  }

  function edit(value: string) {
    setInvalid(false);
    setTyped(value);
  }

  return {
    index,
    typed,
    picked,
    hint,
    invalid,
    solved,
    independent,
    title,
    q,
    correct,
    count,
    last,
    options,
    answer,
    ask,
    retry,
    edit,
    next: () => clear(index + 1),
    showHint: () => setHint(true),
    solve: () => setSolved(true),
  };
}
