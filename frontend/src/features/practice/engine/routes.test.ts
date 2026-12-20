import assert from 'node:assert/strict';
import test from 'node:test';
import { STUDY_CARDS } from '../../../data/curatedCatalog';
import { parseRoute } from '../../../navigation';
import { PRACTICE_MODES } from '../types';
import { STUDY_TOPICS } from './tasks';

test('every published card and topic can be opened directly in any practice mode', () => {
  for (const mode of PRACTICE_MODES) {
    const base = '#games/' + mode;
    assert.deepEqual(parseRoute(base), { tab: 'games', mode });
    for (const { id: formulaId } of STUDY_CARDS) {
      assert.deepEqual(parseRoute(base + '/' + formulaId), { tab: 'games', mode, formulaId });
    }
    for (const { id: topicId } of STUDY_TOPICS) {
      assert.deepEqual(parseRoute(base + '/' + topicId), { tab: 'games', mode, topicId });
    }
    for (const target of [
      'm-trig-a8%2Fnext',
      'constructor',
      'prototype',
      'foo',
      'm-' + 'a'.repeat(90),
    ]) {
      assert.deepEqual(parseRoute(base + '/' + target), { tab: 'games', mode });
    }
  }
});

test('the atlas, collection, profile and multiplayer subpages have independent destinations', () => {
  for (const topicId of ['memory', 'collection', 'profile']) {
    const route = { tab: 'progress', topicId };
    assert.deepEqual(parseRoute('#progress/' + topicId), route);
    assert.deepEqual(parseRoute('#progress/' + topicId + '/m-trig-a8'), {
      ...route,
      formulaId: 'm-trig-a8',
    });
    assert.deepEqual(parseRoute('#progress/' + topicId + '/..'), route);
  }
  for (const duelPage of ['online', 'unranked', 'history', 'friend']) {
    assert.deepEqual(parseRoute('#duels/' + duelPage), { tab: 'duels', duelPage });
  }
  assert.deepEqual(parseRoute('#play'), { tab: 'duels' });
  assert.deepEqual(parseRoute('#duels/bots'), { tab: 'duels', duelPage: 'unranked' });
  assert.deepEqual(parseRoute('#duels/room'), { tab: 'duels', duelPage: 'friend' });
  assert.deepEqual(parseRoute('#duels/friends'), { tab: 'friends' });
  assert.deepEqual(parseRoute('#friends'), { tab: 'friends' });
  assert.deepEqual(parseRoute('#duels/ghost'), { tab: 'duels' });
  assert.deepEqual(parseRoute('#duels/other'), { tab: 'duels' });
  assert.deepEqual(parseRoute('#progress/other'), { tab: 'progress' });
});
