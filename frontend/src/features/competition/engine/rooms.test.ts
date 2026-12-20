import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RoomCatalog } from '../../../types/competition';
import type { RoomSettings } from '../../../types/battle';
import type { SrsRecord } from '../../../types/curriculum';
import { roomError, suggestWeaknesses, filterCatalog } from './rooms';
import { accuracy, comparedSubjects, playedAt, seasonTitle, topicName } from './results';

const ids = ['m-trig-a8', 'm-fsu-3', 'm-int-19'];
const rules: RoomCatalog = {
  formulas: ids.map((formulaId) => ({ formulaId, level: 1, stem: 'Знайдіть результат' })),
  minSeconds: 5,
  maxSeconds: 120,
  maxRounds: 2,
};

test('the deck respects server time, size and uniqueness limits before creating a room', () => {
  const room: RoomSettings = { kind: 'custom', seconds: 5, rounds: 2, formulaIds: ids.slice(0, 2) };
  assert.equal(roomError(room, rules), null);
  for (const seconds of [4, 5.5, 121, NaN, Infinity])
    assert.ok(roomError({ ...room, seconds }, rules));
  for (const rounds of [-1, 0, 1.5, 3, NaN, Infinity])
    assert.ok(roomError({ ...room, rounds }, rules));
  for (const formulaIds of [[], ['m-fsu-3'], ids, [ids[0], ids[0]], ['m-fsu-3', 'unknown']]) {
    assert.ok(roomError({ ...room, formulaIds }, rules));
  }
  const peer: RoomSettings = { kind: 'weakness', friendId: 'friend', seconds: 120, rounds: 2 };
  assert.equal(roomError(peer, rules, 2), null);
  assert.ok(roomError(peer, rules, 1));
  assert.ok(roomError(peer, rules, 0));
  assert.ok(roomError({ ...peer, rounds: 3 }, rules, 4));
});

test('room search intersects a topic with all words and matches local Ukrainian titles', () => {
  const filter = (topic: string, query: string) =>
    filterCatalog(rules.formulas, topic, query).map((item) => item.formulaId);
  assert.deepEqual(filter('', '  КУТА подвійного Косинус '), ['m-trig-a8']);
  assert.deepEqual(filter('alg-integ', 'косинус подвійного кута'), []);
  assert.deepEqual(filter('alg-integ', 'результат'), ['m-int-19']);
  assert.deepEqual(filter('', '   '), ids);
});

test('the optional personal list only contains eligible IDs, ordered without disclosing scores or notes', () => {
  const record = (formulaId: string, mastery: number, wrongCount: number): SrsRecord => ({
    formulaId,
    mastery,
    wrongCount,
    correctCount: 1,
    ease: 2.5,
    intervalDays: 2,
    lastReviewedAt: 100,
    nextReviewAt: 300,
    repetitions: 3,
  });
  const privateData = {
    one: record(ids[0], 22, 4),
    two: record(ids[1], 13, 2),
    three: record(ids[2], 80, 80),
    four: record('private', 0, 100),
  };
  assert.deepEqual(suggestWeaknesses(privateData, rules.formulas), [ids[1], ids[0]]);
  assert.deepEqual(
    suggestWeaknesses({ ...privateData, one: record(ids[0], 1, 0) }, rules.formulas),
    [ids[1]],
  );
});

test('empty histories are distinct from zero accuracy and season dates use Kyiv time', () => {
  const partial = {
    topic: 'geometry',
    mine: { answered: 0, correct: 0 },
    theirs: { answered: 9, correct: 0 },
  };
  const comparisons = comparedSubjects([partial]);
  assert.equal(comparisons.length, 5);
  assert.equal(
    comparisons.find((item) => item.topic === 'geometry'),
    partial,
  );
  assert.equal(accuracy(comparisons.find((item) => item.topic === 'physics')!.mine), null);
  assert.equal(accuracy(partial.mine), null);
  assert.equal(accuracy({ answered: 3, correct: 0 }), 0);
  assert.equal(accuracy({ answered: 3, correct: 2 }), 67);
  assert.equal(topicName('physics'), 'Фізика');
  assert.equal(topicName('geometry'), 'Геометрія');
  assert.match(seasonTitle('2027-01'), /Січень.*2027/);
  assert.match(playedAt('2026-12-31T22:30:00Z'), /2027.*00:30/);
});
