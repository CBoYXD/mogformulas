import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reward, empty } from '../../engine/games/records';
import { loadGameProgress, saveGameProgress, resetGameProgress } from '../../services/gameProgress';

test('saves and resets personal bests per player profile', () => {
  const map = new Map<string, string>();
  const original = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    },
  });
  try {
    const next = reward(empty(), { type: 'record', game: 'blitz', score: 250 });
    assert.equal(saveGameProgress(next, 'p1'), true);
    assert.equal(loadGameProgress('p1').blitz, 250);
    assert.equal(loadGameProgress('p2').blitz, 0);
    resetGameProgress('p1');
    assert.equal(loadGameProgress('p1').blitz, 0);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original });
  }
});
