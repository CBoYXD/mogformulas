import type { SrsMap, SrsRecord } from '../../../types/curriculum';
import type { ReviewKind } from '../../../engine/progress/review';

export const STAGES = [
  'Незнайома',
  'Початківець',
  'Знавець',
  'Експерт',
  'Майстер',
  'Легенда',
] as const;
export type Stage = 0 | 1 | 2 | 3 | 4 | 5;
export const DAY = 86_400_000;
export type Confusion = { answer: string; count: number; formulaId?: string };
export interface TopicResult {
  mode: string;
  topicId: string;
  correct: number;
  total: number;
  durationMs: number;
}
export interface Evidence {
  hinted?: boolean;
  confusedWith?: string;
  session?: TopicResult;
}
export interface Memory {
  stage: Stage;
  timed: number;
  totalMs: number;
  fastestMs?: number;
  streak: number;
  bestStreak: number;
  recovered?: boolean;
  confusions: Confusion[];
  // Only unassisted reconstructions can certify a delayed recall.
  learnedAt?: number;
  weeklyAt?: number;
  monthlyAt?: number;
  weekTest?: boolean;
  monthTest?: boolean;
  records?: TopicResult[];
}

export function stageOf(record?: SrsRecord): Stage {
  // Old successes have no evidence of closed-book reconstruction or elapsed retention.
  return record?.memory?.stage ?? (record?.correctCount ? 1 : 0);
}

export function frequentMistakes(record?: SrsRecord): Confusion[] {
  if (record?.memory?.confusions) return record.memory.confusions;
  const answer = record?.lastMistake?.answer;
  return answer ? [{ answer, count: 1 }] : [];
}

function addConfusion(previous: Confusion[], answer: string, formulaId?: string): Confusion[] {
  const bounded = answer.trim().slice(0, 512);
  if (!bounded) return previous;
  const prior = previous.find((item) => item.answer === bounded);
  return [
    { answer: bounded, count: (prior?.count ?? 0) + 1, formulaId: formulaId ?? prior?.formulaId },
    ...previous.filter((item) => item !== prior),
  ]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

export function checkpoint(memory?: Memory) {
  if (memory?.learnedAt === undefined || memory.monthlyAt !== undefined) return;
  if (memory.weeklyAt === undefined)
    return { kind: 'week' as const, due: memory.learnedAt + 7 * DAY };
  // A learner returning late still needs a separate test, not two clicks in the same minute.
  return {
    kind: 'month' as const,
    due: Math.max(memory.learnedAt + 30 * DAY, memory.weeklyAt + 7 * DAY),
  };
}

function noteConstruction(memory: Memory, clean: boolean, now: number) {
  const test = checkpoint(memory);
  if (test && now >= test.due) {
    if (test.kind === 'week') memory.weekTest = clean;
    else memory.monthTest = clean;
  }
  if (!clean) {
    // Retain the best earned rank. Start a new schedule after the next independent success.
    delete memory.learnedAt;
    delete memory.weeklyAt;
    delete memory.monthlyAt;
    return;
  }
  if (memory.learnedAt === undefined) memory.learnedAt = now;
  memory.stage = Math.max(3, memory.stage) as Stage;
  if (!test || now < test.due) return;
  if (test.kind === 'week') {
    memory.weeklyAt = now;
    if (memory.stage < 4) memory.stage = 4;
  } else {
    memory.monthlyAt = now;
    memory.stage = 5;
  }
}

export function betterResult(candidate: TopicResult, previous?: TopicResult) {
  if (!previous) return true;
  // Prefer more solved cards, then accuracy, then a shorter elapsed time.
  return candidate.correct !== previous.correct
    ? candidate.correct > previous.correct
    : candidate.total !== previous.total
      ? candidate.total < previous.total
      : candidate.durationMs < previous.durationMs;
}

function recordResult(records: TopicResult[] = [], result: TopicResult) {
  if (
    !Number.isInteger(result.total) ||
    result.total < 1 ||
    !Number.isInteger(result.correct) ||
    result.correct < 0 ||
    result.correct > result.total ||
    !Number.isFinite(result.durationMs) ||
    result.durationMs < 0 ||
    !result.topicId ||
    !result.mode
  )
    return records;
  const previous = records.find((r) => r.mode === result.mode && r.topicId === result.topicId);
  return betterResult(result, previous)
    ? [...records.filter((r) => r !== previous), { ...result }]
    : records;
}

export function topicRecords(srs: SrsMap) {
  const best = new Map<string, TopicResult>();
  for (const card of Object.values(srs)) {
    for (const record of card.memory?.records ?? []) {
      const key = record.topicId + '/' + record.mode;
      if (betterResult(record, best.get(key))) best.set(key, record);
    }
  }
  return Array.from(best.values());
}

export function remember(
  previous: SrsRecord | undefined,
  correct: boolean,
  ms: number | null,
  kind: ReviewKind,
  answer: string | undefined,
  now: number,
  evidence: Evidence = {},
): Memory {
  const prior = previous?.memory;
  const streak = correct ? (prior?.streak ?? 0) + 1 : 0;
  const memory: Memory = {
    ...prior,
    stage: stageOf(previous),
    streak,
    bestStreak: Math.max(streak, prior?.bestStreak ?? 0),
    timed: prior?.timed ?? 0,
    totalMs: prior?.totalMs ?? 0,
    confusions: frequentMistakes(previous),
  };
  // The flashcard self-assessment uses a fixed ease adjustment, not a measured response.
  if (kind !== 'recall' && ms !== null && Number.isFinite(ms) && ms >= 0) {
    memory.timed++;
    memory.totalMs += ms;
    if (correct && ms > 0 && !evidence.hinted)
      memory.fastestMs = Math.min(ms, memory.fastestMs ?? Infinity);
  }
  if (!correct && answer)
    memory.confusions = addConfusion(memory.confusions, answer, evidence.confusedWith);
  if (correct && !evidence.hinted) {
    if (previous?.lastMistake && previous.repetitions === 1) memory.recovered = true;
    if (memory.stage === 0) memory.stage = 1;
    if ((kind === 'missing' || kind === 'assemble') && memory.stage < 2) memory.stage = 2;
  }
  if (kind === 'builder') noteConstruction(memory, correct && !evidence.hinted, now);
  if (evidence.session) memory.records = recordResult(memory.records, evidence.session);
  return memory;
}
