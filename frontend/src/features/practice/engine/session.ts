import { grade, type Attempt, type Submission } from './grade';
import type { PracticeTask, SessionPlan } from './tasks';

export interface PracticeSession {
  plan: SessionPlan;
  step: number;
  phase: 'preview' | 'solving' | 'feedback' | 'finished';
  since: number;
  deadline?: number;
  hinted: boolean;
  history: Attempt[];
  feedback: Attempt[];
  durationMs: number;
  last: boolean;
}

export type Intent =
  | { type: 'hide' }
  | { type: 'hint' }
  | { type: 'next' }
  | { type: 'submit'; input: Submission }
  | { type: 'timeout' };

function clock(task: PracticeTask, now: number) {
  if (task.mode === 'missing' && task.previewMs)
    return {
      phase: 'preview' as const,
      deadline: now + task.previewMs,
      since: now,
    };
  return {
    phase: 'solving' as const,
    deadline: task.mode === 'truth' && task.limitMs ? now + task.limitMs : undefined,
    since: now,
  };
}

export function startSession(plan: SessionPlan, now: number): PracticeSession {
  return {
    plan,
    step: 0,
    history: [],
    feedback: [],
    hinted: false,
    durationMs: 0,
    last: false,
    ...clock(plan.tasks[0], now),
  };
}

/** Only the active task can produce evidence. Deadlines are absolute, so a
 * background tab cannot extend a timed answer or credit it a second time. */
export function transition(
  state: PracticeSession,
  step: number,
  intent: Intent,
  now: number,
): PracticeSession {
  const { plan, phase, deadline } = state;
  if (step !== state.step || phase === 'finished' || !Number.isFinite(now) || now < state.since)
    return state;
  if (phase === 'feedback') {
    if (intent.type !== 'next') return state;
    if (state.last) return { ...state, phase: 'finished' };
    return {
      ...state,
      step: step + 1,
      feedback: [],
      hinted: false,
      ...clock(plan.tasks[step + 1], now),
    };
  }
  const task = plan.tasks[step];
  const expired = deadline !== undefined && now >= deadline;
  if (phase === 'preview') {
    if (intent.type !== 'hide' && !(intent.type === 'timeout' && expired)) return state;
    return { ...state, phase: 'solving', since: now, deadline: undefined };
  }
  if (
    intent.type === 'hint' &&
    !state.hinted &&
    (task.mode === 'missing' || task.mode === 'builder')
  )
    return { ...state, hinted: true };
  const input =
    intent.type === 'submit'
      ? intent.input
      : intent.type === 'timeout' && expired
        ? { type: 'truth' as const, selected: null }
        : undefined;
  if (!input) return state;
  const elapsed = now - state.since;
  const attempts = grade(task, input, elapsed, state.hinted);
  if (!attempts) return state;
  const durationMs = state.durationMs + (expired ? deadline - state.since : elapsed);
  const history = [...state.history, ...attempts];
  const last = step === plan.tasks.length - 1 || (task.mode === 'marathon' && !attempts[0].correct);
  if (last && plan.topicId) {
    // One record for the entire topic attempt, even when a pair board reports
    // multiple formula reviews together. Never award a record for a partial exit.
    attempts[attempts.length - 1].evidence.session = {
      topicId: plan.topicId,
      mode: plan.mode,
      correct: history.filter((row) => row.correct).length,
      total: plan.total,
      durationMs,
    };
  }
  return {
    ...state,
    phase: 'feedback',
    deadline: undefined,
    last,
    history,
    feedback: attempts,
    durationMs,
  };
}
