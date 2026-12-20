import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, lessonHash } from './navigation';

test('lesson steps and formula links survive a refresh', () => {
  for (const section of ['explain', 'example', 'check', 'formulas'] as const) {
    const pos = {
      topicId: 'alg-trig-adv',
      lessonId: 'double-cos',
      section,
      formulaId: 'm-trig-a8',
    };
    assert.deepEqual(parseRoute(lessonHash(pos)).position, pos);
  }
  assert.equal(parseRoute('#courses/alg-integ/m-int-19').formulaId, 'm-int-19');
  assert.deepEqual(parseRoute(lessonHash()), { tab: 'courses' });
  assert.equal(parseRoute('#courses/alg-integ/lesson/parts/unknown').position?.section, 'explain');
  assert.equal(parseRoute('#courses/alg-integ/__proto__').formulaId, undefined);
});

test('valid tab links win over legacy autostart URLs', () => {
  const old = '?autostart=1&world=sapper';
  assert.deepEqual(parseRoute('', old), { tab: 'games', mode: 'reactor' });
  assert.deepEqual(parseRoute('#courses', old), { tab: 'courses' });
  assert.equal(parseRoute('#leaderboard/minute', old).topicId, 'minute');
  assert.equal(parseRoute('', '?autostart=1&world=classic').startClassic, true);
  assert.equal(parseRoute('#games/treasure').mode, 'treasure');
});
