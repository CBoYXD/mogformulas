import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDailyStreak } from './streak';
import { createInitialSrsRecord } from '../srs';

test('computeDailyStreak counts consecutive Kyiv days and tolerates not yet studying today', () => {
  const day = 86_400_000;
  const now = Date.parse('2026-12-20T12:00:00Z');
  const rec = (id: string, ms: number) => ({
    ...createInitialSrsRecord(id, ms),
    lastReviewedAt: ms,
  });

  assert.deepEqual(computeDailyStreak({}, now), { streak: 0, activeToday: false });
  assert.deepEqual(
    computeDailyStreak({ a: rec('a', now), b: rec('b', now - day), c: rec('c', now - 2 * day) }, now),
    { streak: 3, activeToday: true },
  );
  assert.deepEqual(
    computeDailyStreak({ a: rec('a', now - day), b: rec('b', now - 2 * day) }, now),
    { streak: 2, activeToday: false },
  );
  assert.deepEqual(
    computeDailyStreak({ a: rec('a', now - 3 * day) }, now, '2026-12-20'),
    { streak: 1, activeToday: true },
  );
});
