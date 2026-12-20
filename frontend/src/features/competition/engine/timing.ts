import type { BattleQueue, BattleView } from '../../../types/battle';

export function secondsOf(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}

/**
 * Milliseconds left on the one deadline that matters now: the open round, the waiting room, or the failed
 * settlement window. `elapsedMs` is client time since the frame arrived. Null when nothing is timed.
 */
export function remainingFor(battle: BattleView, elapsedMs: number): number | null {
  if (battle.status === 'playing') {
    if (battle.treasure) return battle.treasure.deadlineInMs - elapsedMs;
    const round = battle.round;
    return round && !round.revealed ? round.deadlineInMs - elapsedMs : null;
  }
  return battle.deadlineInMs === null ? null : battle.deadlineInMs - elapsedMs;
}

export function remainingForQueue(queue: BattleQueue, elapsedMs: number): number {
  return queue.expiresInMs - elapsedMs;
}
