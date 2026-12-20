import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOOST_MS,
  CATCH_MS,
  collectLoot,
  createDrops,
  type LootDrop,
  type LootKind,
  type LootState,
} from './loot';

const start: LootState = { score: 0, taken: [], boostUntilMs: 0 };
const item = (kind: LootKind, id: string = kind): LootDrop => ({
  id,
  kind,
  startMs: 0,
  durationMs: CATCH_MS,
  lane: 0,
});

test('catch rounds are reproducible, balanced, and always give each key exactly one target', () => {
  assert.equal(CATCH_MS, 10_000);
  assert.deepEqual(createDrops(2468), createDrops(2468));
  assert.notDeepEqual(createDrops(2468), createDrops(2469));
  for (let seed = 0; seed < 1000; seed++) {
    const drops = createDrops(seed);
    assert.equal(new Set(drops.map((d) => d.id)).size, 18);
    assert.equal(drops[0].kind, 'coin');
    const counts = { coin: 0, gem: 0, crown: 0, bomb: 0, rock: 0, bolt: 0 };
    const freeAt = [0, 0, 0, 0];
    for (const [i, d] of drops.entries()) {
      counts[d.kind]++;
      assert.ok(Number.isInteger(d.lane) && d.lane >= 0 && d.lane < 4);
      assert.equal(d.startMs, Math.max(0, i * 500 - 250));
      assert.ok(d.durationMs >= 1300 && d.durationMs <= 1650);
      assert.ok(d.startMs >= freeAt[d.lane]);
      assert.ok(d.startMs + d.durationMs <= CATCH_MS);
      freeAt[d.lane] = d.startMs + d.durationMs + 100;
    }
    assert.deepEqual(counts, { coin: 8, gem: 3, crown: 1, bomb: 2, rock: 2, bolt: 2 });
    assert.ok(drops.slice(2, 5).some((d) => d.kind === 'bolt'));
    assert.ok(drops.slice(10, 13).some((d) => d.kind === 'bolt'));
  }
});

test('collecting is immutable and rejects stale, early, duplicate and unknown events without copying', () => {
  const drops = [
    { ...item('coin'), startMs: 30, durationMs: 400 },
    { ...item('gem'), startMs: 9000 },
  ];
  for (const t of [-1, 0, 29, 430, 4500, NaN, Infinity])
    assert.equal(collectLoot(start, drops, 'coin', t), start);
  assert.equal(collectLoot(start, drops, 'gem', CATCH_MS), start);
  assert.equal(collectLoot(start, drops, 'missing', 40), start);
  const next = collectLoot(start, drops, 'coin', 30);
  assert.deepEqual(next, { score: 10, taken: ['coin'], boostUntilMs: 0 });
  assert.deepEqual(start, { score: 0, taken: [], boostUntilMs: 0 });
  assert.equal(collectLoot(next, drops, 'coin', 429), next);
  assert.equal(collectLoot(next, drops, 'gem', 9999).score, 60);
});

test('lightning refreshes a three-second boost, doubles rewards only, and expires at the boundary', () => {
  const drops = [
    item('bolt'),
    item('bolt', 'refresh'),
    item('coin'),
    item('gem'),
    item('crown'),
    item('bomb'),
    item('rock'),
  ];
  const boosted = collectLoot(start, drops, 'bolt', 100);
  assert.equal(boosted.boostUntilMs, 3100);
  assert.equal(boosted.score, 0);
  assert.equal(collectLoot(boosted, drops, 'coin', 3099).score, 20);
  assert.equal(collectLoot(boosted, drops, 'gem', 3100).score, 50);
  const refreshed = collectLoot(boosted, drops, 'refresh', 1500);
  assert.equal(refreshed.boostUntilMs, 1500 + BOOST_MS);
  const rich = collectLoot(refreshed, drops, 'crown', 3200);
  assert.equal(rich.score, 300);
  assert.equal(collectLoot(rich, drops, 'bomb', 3300).score, 200);
  assert.equal(collectLoot(rich, drops, 'rock', 3300).score, 270);
  assert.equal(collectLoot(boosted, drops, 'crown', 3200).score, 150);
  const poor = collectLoot(boosted, drops, 'bomb', 500);
  assert.equal(poor.score, 0);
  assert.deepEqual(poor.taken, ['bolt', 'bomb']);
});
