import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minuteMistakes } from './reviews';

test('a minute keeps separate mistakes but offers each known card only once for review', () => {
  const wrong = { text: 'Знайдіть квадрат', formulaId: 'm-fsu-1', given: '3', expected: '4' };
  const reviews = [
    wrong,
    { ...wrong, given: '4' },
    { ...wrong, formulaId: 'constructor' },
    { ...wrong, formulaId: null },
    { ...wrong, given: '5' },
  ];
  const result = minuteMistakes({ prompt: null, reviews });
  assert.deepEqual(result.missed, ['m-fsu-1']);
  assert.deepEqual(
    result.corrections.map((q) => q.given),
    ['3', '3', '3', '5'],
  );
  assert.deepEqual(
    result.corrections.map((q) => q.formula?.id),
    ['m-fsu-1', undefined, undefined, 'm-fsu-1'],
  );
  assert.deepEqual(minuteMistakes({ prompt: { text: 'Знайдіть', choices: [] }, reviews }), {
    missed: [],
    corrections: [],
  });
});
