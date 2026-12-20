import test from 'node:test';
import assert from 'node:assert/strict';
import { checkExpressions } from './mathCheck';

test('trig identities and a concrete sign error', () => {
  for (const right of ['2cos(x)^2-1', '1-2sin(x)²', 'cos(α)^2-sin(α)^2']) {
    const result = checkExpressions('identity', 'cos(2x)', right);
    assert.equal(result.mismatch, undefined);
    assert.ok(result.samples.length > 20);
  }
  assert.deepEqual(checkExpressions('identity', 'cos(2x)', '1-2cos(x)^2').mismatch, {
    x: 0,
    left: 1,
    right: -1,
  });
});
test('implicit products, right-associative powers and derivatives', () => {
  assert.equal(checkExpressions('identity', '2^3^2', '512').mismatch, undefined);
  assert.equal(checkExpressions('identity', '-x^2', '-1*x*x').mismatch, undefined);
  assert.equal(checkExpressions('identity', '(2х+1)(x-1)', '2*x^2-x-1').mismatch, undefined);
  assert.equal(
    checkExpressions('derivative', 'x*sin(3x)', 'sin(3x)+3x cos(3x)').mismatch,
    undefined,
  );
  assert.ok(checkExpressions('derivative', 'x*sin(3x)', 'sin(3x)+x cos(3x)').mismatch);
});
test('fundamental theorem, substitution and parts', () => {
  for (const [f, g] of [
    ['2x cos(x^2)', 'sin(x^2)+C'],
    ['x*e^x', '(x-1)e^x+C'],
    ['1/x', 'ln(abs(x))+С'],
    ['1/(2sqrt(x))', '√(x)'],
    ['1/(x+1)^2', '-(x+1)^-1'],
  ]) {
    const result = checkExpressions('integral', f, g);
    assert.equal(result.mismatch, undefined);
    assert.ok(result.samples.length > 5);
  }
  assert.ok(checkExpressions('integral', 'x*e^x', 'x*e^x+C').mismatch);
});
test('reject unknown tokens and surface domain issues', () => {
  for (const bad of [
    'x=y',
    'x^',
    '(x',
    'sin',
    'document.cookie',
    'eval(2)',
    '1'.repeat(161),
    'x2',
    'sqrt()',
  ]) {
    assert.throws(() => checkExpressions('identity', bad, 'x'));
  }
  assert.equal(checkExpressions('identity', 'x/x', '1').domainDifferences, 1);
  assert.equal(checkExpressions('identity', 'ln(-1)', '1').samples.length, 0);
});

test('textbook notation works directly from the formula guide', () => {
  const trig = checkExpressions('identity', 'cos 2α', 'cos²α − sin²α');
  assert.equal(trig.mismatch, undefined);
  assert.ok(trig.samples.length > 20);
  assert.equal(checkExpressions('identity', '1 + ctg²(x)', '1/sin²(x)').mismatch, undefined);
  assert.equal(checkExpressions('integral', '1/x', 'ln|x| + C').mismatch, undefined);
});
