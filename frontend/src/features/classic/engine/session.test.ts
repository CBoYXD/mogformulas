import { strict as assert } from 'node:assert';
import test from 'node:test';
import { createInitialSrsRecord } from '../../../engine/srs';
import { generateSessionTasks } from './session';

const classic = {
  now: 1_778_879_400_000,
  seed: 1289,
  topicIds: ['alg-trig-adv', 'alg-trig-base'],
  world: 'classic' as const,
  sessionType: 'training' as const,
  srs: {},
};

test('an existing classic trigonometry session keeps its order, answer positions and conditions', () => {
  const tasks = generateSessionTasks(classic);
  assert.equal(tasks.length, 20);
  assert.equal(new Set(tasks.map((item) => item.formulaId)).size, 20);
  assert.ok(tasks.every((item) => !item.isBoss && classic.topicIds.includes(item.topicId)));
  // Captured before splitting the generator. This catches a change in random draw order
  // even when the current generator still agrees with a second run of itself.
  assert.deepEqual(
    tasks
      .slice(0, 6)
      .map((item) => [
        item.formulaId,
        item.kind,
        item.correctSequence
          ? item.correctSequence.map((term) => item.tokens?.indexOf(term))
          : item.options?.findIndex((option) => option.id === item.correctOptionId),
      ]),
    [
      ['m-trig-a29', 'tower_quiz', 3],
      ['m-ext-12', 'assemble', [1]],
      ['m-trig-a26', 'find_error', 3],
      ['m-trig-a19', 'tower_quiz', 3],
      ['m-trig-b19', 'assemble', [1]],
      ['m-trig-b5', 'find_error', 0],
    ],
  );
  assert.equal(tasks[0].conditionLatex, String.raw`\cos\alpha\ne0`);
  assert.deepEqual(tasks[1].correctSequence, [
    String.raw`\frac{\sin(\alpha - \beta)}{\cos\alpha \cos\beta}`,
  ]);
});

test('a focused classic review follows the requested cards once and never fills gaps with unrelated tasks', () => {
  const review = {
    ...classic,
    reviewIds: ['m-trig-a29', '__proto__', 'p-kin-3', 'm-trig-a29', 'deleted-id', 'constructor'],
    srs: { 'm-trig-a29': createInitialSrsRecord('m-trig-a29', classic.now) },
    count: 40,
  };
  const tasks = generateSessionTasks(review);
  assert.deepEqual(
    tasks.map((item) => [item.formulaId, item.kind]),
    [
      ['m-trig-a29', 'assemble'],
      ['p-kin-3', 'tower_quiz'],
    ],
  );
  const closed = generateSessionTasks({ ...review, assembleOnly: true });
  assert.deepEqual(
    closed.map((item) => item.formulaId),
    ['m-trig-a29', 'p-kin-3'],
  );
  assert.ok(closed.every((item) => item.kind === 'assemble' && item.correctSequence?.length));
  assert.deepEqual(generateSessionTasks({ ...review, reviewIds: ['missing'] }), []);
});
