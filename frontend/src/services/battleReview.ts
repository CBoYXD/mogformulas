import { FORMULA_MAP } from '../data/formulas';
import { CORE_FORMULA_MAP } from '../data/curatedCatalog';
import type { MinuteState } from '../features/minute/types';
import type { BattleView } from '../types/battle';
import type { RecordReview } from '../engine/progress/review';

const memory = new Map<string, string>();

/** A final result can be re-opened after a refresh, or in another tab. */
function firstView(key: string, ticket: string) {
  if (memory.get(key) === ticket) return false;
  memory.set(key, ticket);
  try {
    if (localStorage.getItem(key) === ticket) return false;
    localStorage.setItem(key, ticket);
  } catch {
    /* Storage is optional. Remember the result until the page closes. */
  }
  return true;
}

export function recordDuel(
  battle: Pick<BattleView, 'status' | 'roomCode' | 'seed' | 'reviews'>,
  playerId: string,
  record: RecordReview,
) {
  if (battle.status !== 'finished' || !battle.reviews?.length) return;
  if (!firstView('mogformulas.lastReviewedDuel.' + playerId, battle.roomCode + '-' + battle.seed))
    return;
  const clean = (value: string) => value.replace(/^\$(.+)\$$/, '$1');
  for (const { stem, formulaId, given, expected, elapsedMs } of battle.reviews) {
    if (!formulaId || !Object.hasOwn(FORMULA_MAP, formulaId)) continue;
    record(
      formulaId,
      given === expected,
      elapsedMs,
      given ? clean(given) : 'Час вичерпано',
      clean(expected),
      stem,
      expected.startsWith('$') ? 'choice' : 'calculation',
    );
  }
}

export function recordMinute(
  state: Pick<MinuteState, 'day' | 'prompt' | 'reviews'>,
  playerId: string,
  record: RecordReview,
) {
  if (state.prompt || !state.reviews?.length) return;
  if (!firstView('mogformulas.lastReviewedMinute.' + playerId, state.day)) return;
  for (const { text, formulaId, given, expected } of state.reviews) {
    if (!formulaId || !Object.hasOwn(CORE_FORMULA_MAP, formulaId)) continue;
    // The contest measures the whole minute, not the time of individual answers.
    record(formulaId, given === expected, null, given, expected, text, 'calculation');
  }
}
