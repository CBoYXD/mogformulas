import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS } from '../data/topics';
import { FORMULA_MAP } from '../data/formulas';
import { generateProblemTasks, PROBLEM_TEMPLATES, specToGameTask } from './problemGenerator';
import { isNumericMatch } from './mentalMath';
import { createRng } from './prng';

test('a calculation session launched from any course stays within it', () => {
  for (const topic of TOPICS) {
    const questions = generateProblemTasks({ topicIds: [topic.id], seed: 42 });
    assert.equal(questions.length, 12);
    for (const q of questions) {
      assert.equal(q.topicId, topic.id);
      assert.equal(FORMULA_MAP[q.formulaId!]?.topicId, topic.id, q.id);
      if (q.expectedNumeric) assert.ok(isNumericMatch(q.expectedNumeric, q.expectedNumeric), q.id);
    }
  }
});

test('signed decimals and fractions can be submitted without collapsing unrelated digits', () => {
  for (const raw of ['−0,5', ' -0.5 ', '1/-2', '-2 / 4', '-.5'])
    assert.equal(isNumericMatch(raw, '-0.5'), true, raw);
  for (const raw of ['0/0', '1/0', '1/', '0xC', '1 2', 'Infinity', '1/2/3', '1+11'])
    assert.equal(isNumericMatch(raw, '12'), false, raw);
});

test('half-angle square fractions represent distinct values, even for cos(x) = ±1/3', () => {
  for (const t of PROBLEM_TEMPLATES.filter((candidate) =>
    candidate.id.startsWith('trig-half-square'),
  )) {
    for (let seed = 0; seed < 220; seed++) {
      const q = t.build(createRng(seed), 'hard');
      const values = [q.answer, ...q.distractors!].map((value) => {
        const [n, d] = value.match(/\d+/g)!.map(Number);
        return ((value.startsWith('-') ? -1 : 1) * n) / d;
      });
      assert.equal(new Set(values).size, 4, q.promptLatex);
      assert.ok(values[0] > 0 && values[0] < 1);
    }
  }
});

test('double-angle cosine offers four distinct fractions and only one correct value', () => {
  const template = PROBLEM_TEMPLATES.find((t) => t.id === 'trig-double-cos')!;
  const variants = new Set<string>();
  for (let seed = 1; seed <= 240; seed++) {
    const question = template.build(createRng(seed), 'medium');
    const [n, d] = question.promptLatex!.match(/\d+/g)!.map(Number);
    variants.add(n + '/' + d);
    const values = [question.answer, ...question.distractors!].map((text) => {
      const [top, bottom] = text.match(/\d+/g)!.map(Number);
      return ((text.startsWith('-') ? -1 : 1) * top) / bottom;
    });
    assert.ok(Math.abs(values[0] - (1 - 2 * (n / d) ** 2)) < 1e-10, question.promptLatex);
    assert.equal(new Set(values).size, 4, question.promptLatex);
    assert.ok(values.every((v) => Math.abs(v) <= 1));
  }
  assert.equal(variants.size, 6);
});

test('every problem replaces its unknown with the result on review', () => {
  for (const t of PROBLEM_TEMPLATES) {
    for (const seed of [3, 16, 42, 77, 181]) {
      const q = t.build(createRng(seed), 'medium');
      assert.ok(q.promptLatex?.includes('?'), t.id);
      const task = specToGameTask(q, createRng(seed), 0);
      assert.equal(
        task.answerDisplayLatex,
        q.promptLatex!.replaceAll('?', q.numericAnswer ?? q.answer),
        t.id,
      );
      assert.ok(!task.answerDisplayLatex!.includes('?'), t.id);
    }
  }
});
