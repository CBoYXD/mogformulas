import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../../navigation';

test('existing game hashes keep their destination and removed treasure redirects to hub', () => {
  for (const mode of ['blitz', 'survival', 'lab', 'reactor', 'daily']) {
    assert.deepEqual(parseRoute('#games/' + mode), { tab: 'games', mode });
  }
  assert.equal(parseRoute('#games/treasure').mode, undefined);
  assert.deepEqual(parseRoute('', '?autostart=1&world=classic'), {
    tab: 'games',
    startClassic: true,
  });
});
