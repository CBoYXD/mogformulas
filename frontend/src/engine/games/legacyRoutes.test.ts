import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRoute } from '../../navigation';
import { dailyDeck, dayKey } from './engine';

test('existing game hashes and old saved autostart URLs keep their destination', () => {
  for (const mode of ['blitz', 'survival', 'lab', 'reactor', 'treasure', 'daily']) {
    assert.deepEqual(parseRoute('#games/' + mode, '?autostart=1&world=classic'), {
      tab: 'games',
      mode,
    });
  }
  for (const [world, mode] of [
    ['sapper', 'reactor'],
    ['terminal', 'blitz'],
    ['treasure', 'treasure'],
  ]) {
    assert.deepEqual(parseRoute('', '?autostart=1&world=' + world), { tab: 'games', mode });
  }
  assert.deepEqual(parseRoute('', '?autostart=1'), { tab: 'games', startClassic: true });
  assert.deepEqual(parseRoute('#games/unknown'), { tab: 'games', mode: undefined });
  assert.deepEqual(parseRoute('#games/constructor'), { tab: 'games', mode: undefined });
  assert.deepEqual(parseRoute('#duels'), { tab: 'duels' });
  assert.deepEqual(parseRoute('#progress'), { tab: 'progress' });
  assert.deepEqual(parseRoute('#leaderboard/minute'), { tab: 'leaderboard', topicId: 'minute' });
});

test('a new training catalogue cannot silently change the existing daily challenge on a fixed date', () => {
  const date = dayKey(new Date('2026-12-18T22:00:00Z'));
  assert.equal(date, '2026-12-19');
  assert.deepEqual(
    dailyDeck(date).map((f) => f.id),
    [
      'p-kin-10',
      'm-circ-9',
      'p-dyn-6',
      'p-cons-10',
      'm-int-2',
      'm-trig-b3',
      'm-prog-5',
      'p-emw-10',
      'p-kin-18',
      'm-circ-7',
    ],
  );
});
