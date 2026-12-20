import test from 'node:test';
import assert from 'node:assert/strict';
import type { Question } from '../../../data/courses/model';
import { assess, displayedAnswer } from './quiz';

const fraction: Question = {
  prompt: 'cos 2α, якщо sin α = 4/5',
  answer: '-0.28',
  hint: 'Використайте 1 − 2 sin²α.',
  explanation: '1 − 32/25 = −7/25.',
};
const attempt = { hint: false, independent: 1 };

test('zero denominator and invalid text leave the first real lesson attempt available', () => {
  for (const value of ['−7/0', '7/', '1 + 2']) {
    assert.deepEqual(assess(fraction, attempt, value), { status: 'invalid' });
  }
  for (const value of ['−7 / 25', '-0,28']) {
    assert.deepEqual(assess(fraction, attempt, value), {
      status: 'graded',
      first: true,
      correct: true,
      independent: 2,
    });
  }
});

test('a hint or correcting a wrong pick permits progress without awarding independent recall', () => {
  const choice = { ...fraction, options: ['−7/25', '7/25'], answer: '−7/25' };
  assert.deepEqual(assess(choice, { ...attempt, hint: true }, choice.answer), {
    status: 'graded',
    first: true,
    correct: true,
    independent: 1,
  });
  assert.deepEqual(assess(choice, attempt, '7/25'), {
    status: 'graded',
    first: true,
    correct: false,
    independent: 1,
  });
  assert.deepEqual(assess(choice, { ...attempt, picked: '7/25' }, choice.answer), {
    status: 'graded',
    first: false,
    correct: true,
    independent: 1,
  });
  assert.deepEqual(assess(choice, { ...attempt, picked: choice.answer }, '7/25'), {
    status: 'locked',
  });
});

test('the review shows exact small fractions without inventing a fraction for irrational answers', () => {
  assert.equal(displayedAnswer({ ...fraction, answer: String(-5 / 14) }), '-5/14');
  assert.equal(displayedAnswer({ ...fraction, answer: String(Math.SQRT2) }), String(Math.SQRT2));
});
