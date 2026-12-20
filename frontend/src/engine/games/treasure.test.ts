import assert from 'node:assert/strict';
import test from 'node:test';
import type { FormulaItem } from '../../types/curriculum';
import { answerKey } from '../formulaContract';
import { points, scoreLabel } from './engine';
import { BOOST_MS, CATCH_MS, LOOT_POINTS } from './loot';
import {
  startTreasure,
  treasureAnswer,
  treasureCollect,
  treasureDeckSize,
  treasureReplay,
  treasureTick,
  TREASURE_GOAL,
  TREASURE_MS,
  type TreasureState,
} from './treasure';

const START = 1_700_000_000_123;

function cards(count: number): FormulaItem[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const lhs = 'f_{' + n + '}(x)';
    return {
      id: 'card-' + n,
      title: 'Функція ' + n,
      grade: 7,
      subject: 'math',
      topicId: 'functions',
      topicTitle: 'Функції',
      branch: 'Алгебра',
      difficulty: 1,
      latex: lhs + '=x+' + n,
      wrongLatex: lhs + '=x-' + n,
      lhs,
      rhsTokens: ['x', '+', String(n)],
      variables: [],
      errorHint: 'Знак',
      intuition: 'Сума',
      detectiveClue: '',
      alchemistIngredients: [],
    };
  });
}

function answer(state: TreasureState, hit: boolean, now = state.phaseAt) {
  assert.equal(state.phase, 'question');
  const { card } = state;
  const value = hit ? card.correct : card.options.find((o) => o !== card.correct)!;
  const feedback = treasureAnswer(state, value, now);
  assert.equal(feedback.phase, 'feedback');
  assert.equal(feedback.selected, value);
  assert.equal(feedback.phaseAt, now);
  assert.equal(feedback.phaseEnd, Math.min(state.end, now + (hit ? 450 : 1100)));
  return feedback;
}

function play(state: TreasureState, ...hits: boolean[]) {
  for (const hit of hits) {
    const feedback = answer(state, hit);
    state = treasureTick(feedback, feedback.phaseEnd);
  }
  return state;
}

test('finite deck removes duplicate ids and equivalent expressions before shuffling', () => {
  const pool = cards(9);
  // Two different identities can belong to one family of related distractors.
  pool[1].answerFamily = pool[2].answerFamily = 'related';
  const duplicateId = { ...pool[0], latex: 'y=x+17' };
  const alias = { ...pool[0], id: 'alias', latex: 'f_{1}(x) = 1 + x' };
  const input = [...pool, duplicateId, alias, pool[3]];
  const original = structuredClone(input);
  assert.equal(treasureDeckSize(input), pool.length);
  const initial = startTreasure(input, 29, START);
  assert.deepEqual(initial, startTreasure(input, 29, START));
  assert.notDeepEqual(initial.deck, startTreasure(input, 31, START).deck);
  assert.equal(initial.end, START + 120_000);
  assert.equal(TREASURE_MS, 120_000);
  assert.equal(TREASURE_GOAL, 3);
  let state = initial;
  const ids: string[] = [];
  for (let i = 0; i < pool.length; i++) {
    assert.equal(state.phase, 'question');
    assert.equal(state.retry, false);
    assert.equal(state.card.premise, undefined);
    assert.equal(state.card.formula.id, initial.deck[i].id);
    assert.equal(state.card.correct, state.card.formula.latex);
    assert.ok(state.card.options.includes(state.card.formula.wrongLatex));
    assert.equal(new Set(state.card.options.map(answerKey)).size, 4);
    ids.push(state.card.formula.id);
    state = play(state, true);
    if (state.phase === 'catch') state = treasureTick(state, state.phaseEnd);
  }
  assert.equal(state.phase, 'done');
  assert.equal(state.waves, 3);
  assert.equal(state.loot.score, 0);
  assert.deepEqual(new Set(ids), new Set(pool.map((card) => card.id)));
  assert.deepEqual(input, original);
  assert.deepEqual(initial, startTreasure(input, 29, START));
});

test('replays continue the unused deck across games while resetting attempts, rewards and clocks', () => {
  const pool = cards(17);
  let state = startTreasure(pool, 9, START);
  const firstPass = state.deck.map((card) => card.id);
  const seen: string[] = [];
  for (let game = 0; game < 6; game++) {
    seen.push(...state.deck.slice(0, 3).map((card) => card.id));
    const wave = play(state, true, true, true);
    assert.equal(wave.phase, 'catch');
    const claimed = treasureCollect(wave, wave.drops[0].id, wave.phaseAt + 10);
    assert.ok(claimed.loot.score > 0);
    const done = treasureTick(claimed, claimed.end);
    assert.equal(done.phase, 'done');
    const now = done.end + 100;
    state = startTreasure(pool, game, now, treasureReplay(done));
    assert.equal(new Set(state.deck.map((card) => card.id)).size, pool.length);
    assert.equal(state.answered, 0);
    assert.equal(state.end, now + TREASURE_MS);
    assert.equal(state.phase, 'question');
    assert.equal(state.retry, false);
    assert.equal(state.loot.score, 0);
    assert.equal(state.waves, 0);
    assert.notEqual(state.card.formula.id, done.lastId);
  }
  assert.deepEqual(seen.slice(0, pool.length), firstPass);
});

test('a replay never starts on the very last prompt, even when it was a retry in a short topic', () => {
  const pool = cards(4);
  const wave = play(startTreasure(pool, 1, START), false, true, true, true);
  const retry = treasureTick(wave, wave.phaseEnd);
  assert.equal(retry.retry, true);
  const done = play(retry, false);
  assert.equal(done.phase, 'done');
  const next = treasureReplay(done);
  assert.deepEqual(next.waiting, []);
  assert.equal(next.lastId, done.deck[0].id);
  const openers = new Set<string>();
  for (let seed = 1; seed <= 64; seed++) {
    const first = startTreasure(pool, seed, START, next);
    assert.equal(first.phase, 'question');
    assert.notEqual(first.card.formula.id, next.lastId);
    assert.equal(first.retries.length, 0);
    openers.add(first.card.formula.id);
  }
  assert.equal(openers.size, 3);
  assert.equal(startTreasure([done.deck[0]], 1, START, next).deck.length, 1);
});

test('a fresh question can use any slot, including the previous correct slot', () => {
  const pool = cards(5);
  const sameSlots = new Set<number>();
  for (let seed = 0; seed < 128; seed++) {
    const first = startTreasure(pool, seed, START);
    const second = play(first, true);
    assert.equal(first.phase, 'question');
    assert.equal(second.phase, 'question');
    const slot = first.card.options.indexOf(first.card.correct);
    if (second.card.options[slot] === second.card.correct) sameSlots.add(slot);
  }
  assert.deepEqual(sameSlots, new Set([0, 1, 2, 3]));
});

test('wrong cards return after three other tasks, at most once, in a different slot', () => {
  for (const count of [1, 2, 3, 4, 5, 12, 25]) {
    const pool = cards(count);
    for (let seed = 1; seed <= 8; seed++) {
      let state = startTreasure(pool, seed, START);
      let previousRetry = false;
      const seen = new Map<string, { index: number; slot: number; retried: boolean }>();
      while (state.phase !== 'done') {
        assert.equal(state.phase, 'question');
        const id = state.card.formula.id;
        const slot = state.card.options.indexOf(state.card.correct);
        const original = seen.get(id);
        if (state.retry) {
          assert.ok(!previousRetry && original && !original.retried);
          assert.ok(state.answered - original.index >= 4);
          assert.notEqual(slot, original.slot);
          original.retried = true;
        } else {
          assert.equal(original, undefined);
          seen.set(id, { index: state.answered, slot, retried: false });
        }
        previousRetry = state.retry;
        state = play(state, false);
      }
      assert.equal(seen.size, count);
      assert.equal(state.answered, count + Math.max(0, count - 3));
      assert.equal(state.waves, 0);
      assert.equal(state.correct, 0);
      assert.ok(state.phaseAt < state.end);
    }
  }
});

test('a catch wave does not count as a fresh question between retries', () => {
  const initial = startTreasure(cards(5), 1, START);
  const repeat = play(initial, false, false, true, true);
  assert.equal(repeat.retry, true);
  assert.equal(repeat.card?.formula, initial.deck[0]);
  const wave = play(repeat, true);
  assert.equal(wave.phase, 'catch');
  const fresh = treasureTick(wave, wave.phaseEnd);
  assert.equal(fresh.card?.formula, initial.deck[4]);
  assert.equal(fresh.retry, false);
  const retry = play(fresh, true);
  assert.equal(retry.retry, true);
  assert.equal(retry.card?.formula, initial.deck[1]);
  const done = play(retry, true);
  assert.equal(done.phase, 'done');
  assert.equal(done.answered, 7);
  assert.equal(done.correct, 5);
});

test('three total hits open a ten-second wave, no score for answers, no lost progress on misses', () => {
  const initial = startTreasure(cards(12), 9, START);
  const second = play(initial, true);
  const third = play(second, false);
  assert.equal(third.progress, 1);
  const wave = play(third, true, true);
  assert.equal(wave.phase, 'catch');
  assert.equal(wave.phaseAt, START + 3 * 450 + 1_100);
  assert.equal(wave.phaseEnd, wave.phaseAt + 10_000);
  assert.equal(CATCH_MS, 10_000);
  assert.equal(wave.answered, 4);
  assert.equal(wave.progress, 3);
  assert.equal(wave.correct, 3);
  assert.equal(wave.waves, 1);
  assert.equal(wave.card, null);
  assert.equal(wave.loot.score, 0);
  assert.equal(treasureTick(wave, wave.phaseEnd - 1), wave);
  const next = treasureTick(wave, wave.phaseEnd);
  assert.equal(next.phase, 'question');
  assert.equal(next.progress, 0);
  assert.equal(next.phaseAt, wave.phaseEnd);
  assert.equal(next.phaseEnd, initial.end);
  assert.equal(next.retry, false);
  const repeat = play(next, true);
  assert.equal(repeat.retry, true);
  assert.equal(repeat.card?.formula, second.card?.formula);
  for (const n of [0, 1, 2, 3, 5, 11, 21, 87]) {
    assert.equal(points('treasure', n, 9, true), 0);
    assert.equal(scoreLabel('treasure', n), scoreLabel('blitz', n));
  }
  assert.equal(scoreLabel('treasure', 2), '2 бали');
});

test('input and timer events outside the current phase are idempotent', () => {
  const initial = startTreasure(cards(6), 100, START);
  assert.equal(initial.phase, 'question');
  const option = initial.card.correct;
  for (const now of [START - 1, initial.end, initial.end + 1, NaN, Infinity]) {
    assert.equal(treasureAnswer(initial, option, now), initial);
  }
  assert.equal(treasureAnswer(initial, 'missing', START), initial);
  assert.equal(treasureCollect(initial, 'missing', START), initial);
  assert.equal(treasureTick(initial, initial.end - 1), initial);
  const feedback = answer(initial, true, START + 13);
  assert.equal(treasureAnswer(feedback, option, feedback.phaseAt), feedback);
  assert.equal(treasureTick(feedback, feedback.phaseEnd - 1), feedback);
  assert.equal(treasureCollect(feedback, 'missing', feedback.phaseAt), feedback);
  const done = treasureTick(initial, initial.end);
  assert.equal(done.phase, 'done');
  assert.equal(done.answered, 0);
  assert.equal(treasureAnswer(done, option, done.phaseAt), done);
  assert.equal(treasureTick(done, done.end + 100), done);
  assert.equal(treasureCollect(done, 'missing', done.phaseAt), done);
});

test('only active drops score, wave reset keeps points and clears collected ids and boosts', () => {
  const initial = startTreasure(cards(7), 34, START);
  const wave = play(initial, true, true, true);
  const coin = wave.drops.find((d) => d.kind === 'coin')!;
  const bolt = wave.drops.find((d) => d.kind === 'bolt')!;
  for (const time of [
    wave.phaseAt - 1,
    wave.phaseEnd,
    wave.phaseAt + coin.startMs + coin.durationMs,
  ]) {
    assert.equal(treasureCollect(wave, coin.id, time), wave);
  }
  assert.equal(treasureAnswer(wave, initial.card!.correct, wave.phaseAt), wave);
  assert.equal(treasureCollect(wave, 'missing', wave.phaseAt), wave);
  assert.equal(treasureCollect(wave, bolt.id, wave.phaseAt + bolt.startMs - 1), wave);
  const collected = treasureCollect(wave, coin.id, wave.phaseAt + coin.startMs);
  assert.equal(collected.loot.score, LOOT_POINTS.coin);
  assert.equal(treasureCollect(collected, coin.id, wave.phaseAt + coin.startMs + 1), collected);
  const boosted = treasureCollect(collected, bolt.id, wave.phaseAt + bolt.startMs);
  assert.equal(boosted.loot.boostUntilMs, bolt.startMs + BOOST_MS);
  const next = play(treasureTick(boosted, boosted.phaseEnd), true, true, true);
  assert.equal(next.waves, 2);
  assert.equal(next.phase, 'catch');
  assert.deepEqual(next.loot, { score: collected.loot.score, boostUntilMs: 0, taken: [] });
  assert.notDeepEqual(wave.drops, next.drops);
  assert.equal(treasureCollect(next, coin.id, next.phaseAt + coin.startMs), next);
  assert.deepEqual(wave, play(initial, true, true, true));
});

test('the shared clock clips feedback and catches, including delayed ticks', () => {
  const initial = startTreasure(cards(7), 75, START);
  const almost = play(initial, true, true);
  const end = initial.end;
  for (const hit of [true, false]) {
    const last = answer(almost, hit, end - 10);
    assert.equal(last.phaseEnd, end);
    const done = treasureTick(last, end + 1);
    assert.equal(done.phase, 'done');
    assert.equal(done.phaseAt, end);
    assert.equal(done.waves, 0);
  }
  const hit = answer(almost, true, end - 550);
  const clipped = treasureTick(hit, end - 60);
  assert.equal(clipped.phase, 'catch');
  assert.equal(clipped.phaseAt, end - 100);
  assert.equal(clipped.phaseEnd, end);
  assert.equal(treasureCollect(clipped, clipped.drops[0].id, end), clipped);
  assert.equal(treasureTick(clipped, end).phase, 'done');
  const normal = answer(almost, true);
  const wave = treasureTick(normal, normal.phaseEnd);
  const resumed = treasureTick(normal, wave.phaseEnd + 2_000);
  assert.deepEqual(resumed, treasureTick(wave, wave.phaseEnd));
  assert.equal(resumed.phaseAt, wave.phaseEnd);
  assert.equal(resumed.end, end);
  assert.equal(treasureTick(normal, end + 1).phase, 'done');
});

test('empty and exhausted decks finish early, preserving the last earned catch', () => {
  const empty = startTreasure([], 4, START);
  assert.equal(empty.phase, 'done');
  assert.equal(empty.phaseAt, START);
  assert.equal(empty.card, null);
  const single = play(startTreasure(cards(1), 5, START), false);
  assert.equal(single.phase, 'done');
  assert.equal(single.phaseAt, START + 1100);
  assert.equal(single.answered, 1);
  const wave = play(startTreasure(cards(3), 6, START), true, true, true);
  assert.equal(wave.phase, 'catch');
  const taken = treasureCollect(wave, wave.drops[0].id, wave.phaseAt);
  const done = treasureTick(taken, taken.phaseEnd);
  assert.equal(done.phase, 'done');
  assert.equal(done.phaseAt, taken.phaseEnd);
  assert.ok(done.phaseAt < done.end);
  assert.equal(done.loot.score, LOOT_POINTS.coin);
  assert.equal(done.waves, 1);
});

test('post-game review preserves both picks but marks only a corrected retry as fixed', () => {
  const state = startTreasure(cards(4), 16, START);
  const first = answer(state, false);
  assert.equal(first.phase, 'feedback');
  const wave = play(treasureTick(first, first.phaseEnd), true, true, true);
  const retry = treasureTick(wave, wave.phaseEnd);
  const fixed = play(retry, true);
  const missed = answer(retry, false);
  assert.deepEqual(state.misses, []);
  assert.deepEqual(fixed.misses, [{ card: first.card, picks: [first.selected], fixed: true }]);
  assert.deepEqual(missed.misses, [
    { card: first.card, picks: [first.selected, missed.selected], fixed: false },
  ]);
  assert.deepEqual(first.misses, [{ card: first.card, picks: [first.selected], fixed: false }]);
  const next = startTreasure(cards(4), 12, first.end, treasureReplay(fixed));
  assert.deepEqual(next.misses, []);
});
