import test from 'node:test';
import assert from 'node:assert/strict';
import { functions, reduceAngle } from './reduction';
import { rad } from './angleGeometry';

test('sign and cofunction agree with the original expression in every quadrant', () => {
  const evaluate = {
    sin: Math.sin,
    cos: Math.cos,
    tg: Math.tan,
    ctg: (n: number) => 1 / Math.tan(n),
  };
  for (const fn of functions)
    for (const base of [0, 90, 180, 270, 360])
      for (const direction of [1, -1])
        for (let alpha = 5; alpha < 90; alpha += 5) {
          const result = reduceAngle(fn, base, direction * alpha);
          assert.ok(
            Math.abs(
              evaluate[fn](rad(result.degrees)) -
                (result.positive ? 1 : -1) * evaluate[result.name](rad(alpha)),
            ) < 1e-10,
          );
        }
});
