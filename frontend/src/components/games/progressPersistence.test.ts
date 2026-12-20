import assert from 'node:assert/strict';
import test from 'node:test';
import { reward } from '../../engine/games/rewards';
import { loadGameProgress, saveGameProgress, resetGameProgress } from '../../services/gameProgress';

test('existing per-profile wallet, daily marks and one-off duel credit survive a save and a guest reset', () => {
  // A private map implements only Web Storage. Persistence code, schema and rewards are real.
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const entries = new Map<string, string>();
  const marks = [true, true, true, true, true, true, false, false, false, false];
  entries.set(
    'mogformulas.games.v1.anna',
    JSON.stringify({
      gold: 70,
      owned: ['midnight', 'emerald'],
      skin: 'emerald',
      badges: ['circle'],
      badge: 'circle',
      daily: { date: '2026-12-19', marks, correct: 99 },
      claimedDuels: ['duel-1'],
      treasure: 210,
      blitz: 1150,
    }),
  );
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (id: string) => entries.get(id) ?? null,
      setItem: (id: string, data: string) => entries.set(id, data),
      removeItem: (id: string) => entries.delete(id),
    },
  });
  try {
    const current = loadGameProgress('anna');
    assert.equal(current.daily?.correct, 6);
    assert.equal(current.blitz, 1150);
    assert.equal(current.skin, 'emerald');
    assert.equal(current.badge, 'circle');
    assert.equal(reward(current, { type: 'treasure', duel: 'duel-1', score: 400 }), current);
    const updated = reward(current, { type: 'treasure', duel: 'duel-2', score: 300 });
    assert.ok(saveGameProgress(updated, 'anna'));
    assert.ok(saveGameProgress({ ...loadGameProgress(), gold: 5 }));
    assert.equal(loadGameProgress('guest').gold, 5);
    assert.equal(loadGameProgress('ivan').gold, 0);
    resetGameProgress();
    assert.equal(loadGameProgress().gold, 0);
    const reloaded = loadGameProgress('anna');
    assert.equal(reloaded.gold, 85);
    assert.equal(reloaded.treasure, 300);
    assert.deepEqual(reloaded.claimedDuels, ['duel-1', 'duel-2']);
    assert.deepEqual(reloaded.daily?.marks, marks);
  } finally {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
