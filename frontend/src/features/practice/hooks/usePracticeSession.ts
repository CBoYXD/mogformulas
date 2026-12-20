import { useCallback, useRef, useState } from 'react';
import { soundEngine } from '../../../services/sound';
import type { RecordReview } from '../../../engine/progress/review';
import { startSession, transition, type Intent } from '../engine/session';
import type { SessionPlan } from '../engine/tasks';

/** React can batch two taps and a deadline. Apply them to the last accepted
 * state synchronously before recording any attempts. */
export function usePracticeSession(plan: SessionPlan, onRecord: RecordReview) {
  const [state, setState] = useState(() => startSession(plan, Date.now()));
  const current = useRef(state);
  const { step } = state;

  const dispatch = useCallback(
    (intent: Intent) => {
      const previous = current.current;
      const next = transition(previous, step, intent, Date.now());
      if (next === previous) return;
      current.current = next;
      setState(next);
      if (next.phase === 'feedback') {
        for (const row of next.feedback) {
          onRecord(
            row.card.id,
            row.correct,
            row.ms,
            row.answer,
            row.expected,
            row.question,
            row.mode,
            row.explanation,
            row.promptLatex,
            undefined,
            row.evidence,
          );
        }
        if (next.feedback.every((row) => row.correct)) soundEngine.playCorrect('classic', step + 1);
        else soundEngine.playWrong('classic');
      }
      if (intent.type === 'next') window.scrollTo(0, 0);
    },
    [step, onRecord],
  );

  const timeout = useCallback(() => dispatch({ type: 'timeout' }), [dispatch]);
  return { state, task: plan.tasks[step], dispatch, timeout };
}
