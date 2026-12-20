import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateProblemTasks,
  specToGameTask,
  type ProblemSpec,
} from '../../../engine/problemGenerator';
import { createRng } from '../../../engine/prng';

function deck(topicIds: string[]) {
  return generateProblemTasks({ topicIds, seed: 1948, count: 7 }).map((task) => [
    task.id,
    task.formulaId,
    task.expectedNumeric ??
      task.options?.find((option) => option.id === task.correctOptionId)?.label,
    task.options?.findIndex((option) => option.id === task.correctOptionId),
  ]);
}

test('a seeded mixed session retains its formula links, answers and response types', () => {
  assert.deepEqual(deck([]), [
    ['prob-0-fsu-diff-squares', 'm-fsu-3', '209', undefined],
    ['prob-1-phy-stat-pressure', 'p-stat-3', '40', 3],
    ['prob-2-phy-dc-ohm', 'p-dc-2', '8', 3],
    ['prob-3-phy-osc-wave', 'p-osc-4', '25', 2],
    ['prob-4-trig-half-sign', 'm-ext-4', '\\frac{1}{2}', 2],
    ['prob-5-phy-estat-cap-energy', 'p-es-5', '7200', 2],
    ['prob-6-derivative-product', 'm-der-13', '175', undefined],
  ]);
});

test('a narrow selection exhausts each shuffled deck before repeat, even at a refill boundary', () => {
  const cards = deck(['geo-tri', 'phy-kin']);
  assert.deepEqual(
    cards.map((record) => record.slice(1)),
    [
      ['m-tri-3', '39', 2],
      ['p-kin-1', '80', 3],
      ['p-kin-3', '360', 1],
      ['m-tri-2', '24', undefined],
      ['m-tri-3', '72', 0],
      ['p-kin-1', '220', undefined],
      ['p-kin-3', '230', 3],
    ],
  );
  for (let seed = 1; seed <= 25; seed++) {
    const questions = generateProblemTasks({ topicIds: ['phy-dc'], count: 14, seed });
    for (let i = 1; i < questions.length; i++)
      assert.notEqual(questions[i].formulaId, questions[i - 1].formulaId);
  }
});

test('conversion respects a zero answer, removes distractor duplicates and preserves the given timer', () => {
  const spec: ProblemSpec = {
    id: 'zero',
    topicId: 'alg-quad',
    subject: 'math',
    difficulty: 1,
    title: 'Нуль',
    questionText: 'Обчисліть різницю',
    promptLatex: '0-0=?',
    answer: '0',
    distractors: ['0', ' 0 ', '', '  1 ', '1', '   '],
    explanation: 'Віднімаємо рівні величини.',
  };
  const choice = specToGameTask(spec, createRng(11), 3, 12);
  assert.equal(choice.kind, 'tower_quiz');
  assert.equal(choice.timeLimitSec, 12);
  assert.equal(choice.options?.find((o) => o.id === choice.correctOptionId)?.label, '0');
  assert.equal(new Set(choice.options?.map((o) => o.label.trim())).size, 4);
  assert.ok(choice.options?.every((o) => o.label.trim()));
  const input = specToGameTask({ ...spec, numericAnswer: '0' }, createRng(11), 3, 12);
  assert.equal(input.kind, 'terminal_ddos');
  assert.equal(input.expectedNumeric, '0');
  assert.equal(input.options, undefined);
  assert.equal(input.answerDisplayLatex, '0-0=0');
  assert.equal(input.id, choice.id);
});

test('saved topics missing from the current pack still produce a full timed session', () => {
  for (const [difficulty, seconds] of [
    ['easy', 30],
    ['medium', 24],
    ['hard', 16],
  ] as const) {
    const tasks = generateProblemTasks({ topicIds: ['removed-course'], seed: 61, difficulty });
    assert.equal(tasks.length, 12);
    assert.ok(tasks.every((task) => task.timeLimitSec === seconds));
    assert.equal(new Set(tasks.map((task) => task.id)).size, tasks.length);
  }
});

test('a word problem with no displayed equation still supplies one correct option and three distractors', () => {
  const problem: ProblemSpec = {
    id: 'count',
    topicId: 'alg-quad',
    subject: 'math',
    difficulty: 1,
    title: 'Корені',
    questionText:
      'Скільки різних дійсних коренів має квадратне рівняння з нульовим дискримінантом?',
    explanation: 'За нульового дискримінанта обидва корені збігаються.',
    answer: '1',
  };
  const task = specToGameTask(problem, createRng(7), 0);
  assert.equal(task.timeLimitSec, 25);
  assert.equal(task.answerDisplayLatex, undefined);
  assert.equal(new Set(task.options?.map((option) => option.label)).size, 4);
  assert.deepEqual(
    task.options
      ?.filter((option) => option.id === task.correctOptionId)
      .map((option) => option.label),
    ['1'],
  );
});
