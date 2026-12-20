import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { matchesAssembly } from '../../engine/assembly';
import { isNumericMatch, parseNumericAnswer } from '../../engine/mentalMath';
import { reviewDetails, type RecordReview } from '../../engine/progress/review';
import { soundEngine } from '../../services/sound';
import type { GameTask } from '../../types/curriculum';
import { MIN_RECORDED_RESPONSE_MS } from './constants';
import type { AnswerFeedback } from './types';

interface Props {
  task: GameTask;
  paused: boolean;
  recordAnswer: (correct: boolean) => void;
  onRecordFormulaResult: RecordReview;
}

/** Every task mounts afresh. Only active study time influences review intervals. */
export function useTaskAnswer({ task, paused, recordAnswer, onRecordFormulaResult }: Props) {
  const [numericInput, setNumericInput] = useState('');
  const [selectedTokens, setSelectedTokens] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const elapsed = useRef(0);
  const start = useRef(0);
  const submitted = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (paused) return;
    start.current = performance.now();
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      elapsed.current += performance.now() - start.current;
    };
  }, [paused]);

  function commit(correct: boolean, optionId?: string, message?: string, recall = false) {
    if (paused || submitted.current) return;
    submitted.current = true;
    const ms = Math.max(
      MIN_RECORDED_RESPONSE_MS,
      Math.round(elapsed.current + performance.now() - start.current),
    );
    if (correct) soundEngine.playCorrect('classic', 1);
    else soundEngine.playWrong('classic');
    if (task.formulaId && recall) {
      onRecordFormulaResult(
        task.formulaId,
        correct,
        ms,
        undefined,
        task.answerDisplayLatex,
        task.title,
        'recall',
        task.explanation,
        task.lhsLatex,
      );
    } else if (task.formulaId) {
      const detail = reviewDetails(task, optionId, numericInput, selectedTokens);
      onRecordFormulaResult(
        task.formulaId,
        correct,
        ms,
        detail.answer,
        detail.expected,
        task.questionText,
        detail.kind,
        task.explanation,
        task.numericPromptLatex ?? task.lhsLatex,
        task.id.match(/^prob-\d+-(.+)$/)?.[1],
      );
    }
    recordAnswer(correct);
    setFeedback({ correct, selectedOptionId: optionId, message, flaggedFast: false, points: 0 });
  }

  function handleSubmitTokens() {
    if (!task.tokens || !task.correctSequence || !selectedTokens.length) return;
    const chosen = selectedTokens.map((i) => task.tokens![i]);
    commit(matchesAssembly(chosen, task.correctSequence, Boolean(task.orderMatters)));
  }
  function handleSubmitNumeric(e?: FormEvent) {
    e?.preventDefault();
    if (!Number.isFinite(parseNumericAnswer(numericInput))) return;
    const valid = isNumericMatch(numericInput, task.expectedNumeric ?? '');
    commit(valid, undefined, valid ? undefined : 'Очікувана відповідь · ' + task.expectedNumeric);
  }
  function addToken(index: number) {
    if (submitted.current || !task.tokens?.[index]) return;
    soundEngine.playClick();
    setSelectedTokens((prev) => (prev.includes(index) ? prev : [...prev, index]));
  }
  function moveToken(from: number, to: number) {
    if (submitted.current) return;
    setSelectedTokens((prev) => {
      if (from === to || Math.min(from, to) < 0 || Math.max(from, to) >= prev.length) return prev;
      const next = [...prev];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }
  return {
    feedback,
    numericInput,
    setNumericInput,
    inputRef,
    selectedTokens,
    addToken,
    moveToken,
    handleSubmitTokens,
    handleSubmitNumeric,
    rateRecall: (known: boolean) => commit(known, undefined, undefined, true),
    handleSelectOption: (id: string) => commit(task.correctOptionId === id, id),
    handleInterrogationChoice: (lie: boolean) =>
      commit(lie === Boolean(task.isLie), lie ? 'lie' : 'truth'),
    removeToken: (index: number) => setSelectedTokens((prev) => prev.filter((_, i) => i !== index)),
    clearTokens: () => setSelectedTokens([]),
    appendKey: (key: string) => setNumericInput((v) => v + key),
    eraseKey: () => setNumericInput((v) => v.slice(0, -1)),
  };
}
