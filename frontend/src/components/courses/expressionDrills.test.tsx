import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { checkExpressions } from '../../engine/assistant/mathCheck';
import { StepChecker } from '../assistant/StepChecker';
import { courseMap } from '../../data/courses/curriculum';
import { drills } from '../../data/courses/expressionDrills';

test('expression exercises link to existing lessons and all worked answers match the target', () => {
  for (const [key, drill] of Object.entries(drills)) {
    const [topic, lesson] = key.split('/');
    assert.ok(
      courseMap.get(topic)?.lessons.some((l) => l.id === lesson),
      key,
    );
    katex.renderToString(drill.formula, { strict: 'error', throwOnError: true });
    const result = checkExpressions(drill.kind, drill.source, drill.example);
    assert.equal(result.mismatch, undefined, key);
    assert.ok(result.samples.length >= 10, key);
    assert.ok(checkExpressions(drill.kind, drill.source, '0').mismatch, key);
  }
});

test('lesson checker opens with a blank solution and a single exercise', () => {
  const html = renderToStaticMarkup(
    <StepChecker exercise={drills['alg-integ/parts']} discuss={() => {}} />,
  );
  assert.equal((html.match(/<input/g) || []).length, 1);
  assert.match(html, /Перевірити похідною/);
  assert.match(html, /value=""/);
  assert.doesNotMatch(html, /<select/);
  assert.ok(checkExpressions('integral', 'x*sin(x)', 'sin(x)+x*cos(x)').mismatch);
  assert.equal(checkExpressions('integral', 'x*sin(x)', '-x cos(x)+sin(x)+C').mismatch, undefined);
});
