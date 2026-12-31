import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  curveIds,
  curves,
  cardCurve,
  cardPoint,
  lessonCurve,
  calculusPair,
  groups,
} from './functions';
import { curve as makeCurve, type Curve } from './curve';
import { valueAt, graphWindow, plotPath } from './plot';
import { FunctionGraph } from './FunctionGraph';
import { COURSES } from '../../data/courses/curriculum';

test('plot gaps, inverses and logarithmic bases', () => {
  for (const id of ['log', 'logHalf', 'ln', 'lg'] as const) {
    assert.equal(valueAt(curves[id], 1) === 0, true);
    for (const x of [0, -1]) assert.ok(!Number.isFinite(valueAt(curves[id], x)));
  }
  assert.equal(valueAt(curves.log, 4), 2);
  assert.equal(valueAt(curves.logHalf, 4), -2);
  for (const id of ['tan', 'cot', 'inverse', 'rational', 'halfTan'] as const)
    for (const x of curves[id].poles ?? []) assert.ok(!Number.isFinite(valueAt(curves[id], x)));
  for (const x of [-2, -1, 0, 1, 2]) assert.equal(valueAt(curves.log, valueAt(curves.exp, x)), x);
  assert.ok(Number.isNaN(valueAt(curves.kinetic, -1)));
});

test('every graph renders finite SVG coordinates and every lesson links one', () => {
  for (const initial of curveIds) {
    const html = renderToStaticMarkup(<FunctionGraph initial={initial} expanded />);
    assert.ok(!/NaN|Infinity/.test(html), initial);
    assert.ok(html.includes('fn-plane'));
  }
  assert.equal(Object.values(groups).flatMap((g) => Object.keys(g)).length, curveIds.length);
  for (const course of COURSES) {
    for (const lesson of course.lessons) assert.ok(lessonCurve(course.id, lesson.id), lesson.id);
    for (const card of course.formulas) {
      const graph = cardCurve(card);
      assert.ok(graph && curves[graph], card.id);
      if (cardPoint(card) !== undefined) assert.ok((curves[graph] as Curve).radians, card.id);
    }
  }
});

test('equation cards show the stated intersections, missing roots and limiting values', () => {
  const all = COURSES.flatMap((course) => course.formulas);
  const lookup = (id: string): Curve => curves[cardCurve(all.find((c) => c.id === id)!)!];
  const two = lookup('m-quad-13');
  const one = lookup('m-quad-14');
  const none = lookup('m-quad-15');
  const same = lookup('m-lin-10');
  const parallel = lookup('m-lin-9');
  assert.ok(valueAt(two, 2) === 0);
  assert.ok(valueAt(two, 3) === 0);
  assert.ok(valueAt(one, 1) === 0);
  for (let i = -200; i <= 200; i++) {
    const x = i / 20;
    assert.equal(valueAt(one, x) === 0, x === 1);
    assert.ok(valueAt(none, x) > 0);
    assert.equal(valueAt(same, x), valueAt(same.companion!, x));
    assert.ok(valueAt(parallel, x) !== valueAt(parallel.companion!, x));
  }
  assert.equal(valueAt(lookup('m-lin-1'), 0), 0);
  assert.equal(valueAt(lookup('m-root-1'), 4), 2);
  assert.equal(valueAt(lookup('m-root-1').companion!, 4), -2);
  assert.ok(Number.isNaN(valueAt(lookup('m-pow-14'), 0)));
  assert.equal(valueAt(lookup('m-prog-8'), 3), 7 / 8);
  const inverse = lookup('m-fn10-7');
  assert.equal(valueAt(inverse, 3), 8);
  assert.equal(valueAt(inverse.companion!, 8), 3);
  assert.ok(Number.isNaN(valueAt(lookup('m-trig-a10'), Math.PI / 4)));
  const halfSin = lookup('m-trig-a27');
  const halfCos = lookup('m-trig-a28');
  for (let i = -40; i <= 40; i++) {
    const x = i / 20;
    const s = valueAt(halfSin, x);
    const c = valueAt(halfCos, x);
    assert.ok(Math.abs(c - s - Math.cos(x)) < 1e-12);
  }
});

test('inspection points are in the viewport and discrete data never draws connecting segments', () => {
  for (const id of curveIds) {
    const curve: Curve = curves[id];
    const view = graphWindow(curve);
    const x = curve.initial ?? 1;
    const y = valueAt(curve, x);
    assert.ok(view.min <= x && x <= view.max, id);
    if (id !== 'excluded') assert.ok(view.low <= y && y <= view.limit, id);
    assert.equal(view.X(view.min), 32);
    assert.equal(view.Y(view.limit), 18);
    if (curve.integer) {
      assert.ok(Number.isNaN(valueAt(curve, 1.5)), id);
      assert.equal(plotPath(curve, view), '', id);
    }
  }
  assert.equal(valueAt(curves.geometric, 6), 32);
  assert.equal(valueAt(curves.pairs, 5), 10);
  assert.ok(Number.isNaN(valueAt(curves.excluded, 2)));
  const broken = makeCurve('y = 1/(x − ⅓)', (x) => 1 / (x - 1 / 3), '', { poles: [1 / 3] });
  assert.equal(plotPath(broken, graphWindow(broken)).split('M').length - 1, 2);
});

test('geometry and physics examples keep their units, symmetries and boundary values', () => {
  const circle = curves.circle;
  const view = graphWindow(circle);
  assert.ok(Math.abs(view.X(4) - view.X(0) - (view.Y(0) - view.Y(4))) < 1e-9);
  for (const half of [circle, circle.companion!]) {
    const line = plotPath(half, view);
    for (const x of [-4, 4])
      assert.ok(line.includes(view.X(x).toFixed(2) + ' ' + view.Y(0).toFixed(2)));
    assert.ok(Number.isNaN(valueAt(half, 5)));
  }
  assert.equal(valueAt(curves.segment, Math.PI), 2 * Math.PI);
  assert.equal(valueAt(curves.arc, 360), 6 * Math.PI);
  assert.equal(valueAt(curves.ball, 2) / valueAt(curves.ball, 1), 8);
  assert.equal(valueAt(curves.isobar, 200), 2 * valueAt(curves.isobar, 100));
  assert.equal(valueAt(curves.isochore, 300), 150);
  assert.equal(valueAt(curves.throwRange, 45), 10);
  assert.ok(Math.abs(valueAt(curves.throwRange, 30) - valueAt(curves.throwRange, 60)) < 1e-10);
  assert.equal(valueAt(curves.contraction, 0.6), 1.6);
  assert.ok(Number.isNaN(valueAt(curves.contraction, 1)));
  for (let x = 0; x <= 180; x += 15) {
    assert.ok(
      Math.abs(Math.hypot(valueAt(curves.projectedX, x), valueAt(curves.projectedY, x)) - 2) <
        1e-10,
    );
  }
});

test('each illustrated primitive and derivative agrees with the graph slope in its domain', () => {
  let checked = 0;
  for (const id of curveIds) {
    for (const topic of ['alg-integ', 'alg-deriv']) {
      const pair = calculusPair(id, topic);
      if (!pair?.kind) continue;
      const [source, expected] =
        pair.kind === 'derivative' ? [curves[id], pair] : [pair, curves[id]];
      const step = 1e-6;
      for (const x of [-1.8, -1.1, -0.8, -0.26, 0.2, 0.5, 0.8, 1.25, 1.9, 2.4]) {
        const y = valueAt(expected, x);
        if (!Number.isFinite(y)) continue;
        const slope = (valueAt(source, x + step) - valueAt(source, x - step)) / (2 * step);
        assert.ok(Math.abs(slope - y) < 1e-6 * Math.max(1, Math.abs(y)), id + ' at ' + x);
        checked++;
      }
    }
  }
  assert.ok(checked > 250);
});

test('the table and reduction graphs start at their own worked angle', () => {
  const cards = COURSES.find((c) => c.id === 'alg-trig-base')!.formulas;
  const table = cards.filter((f) => f.id.startsWith('m-trig-t'));
  assert.equal(table.length, 38);
  for (const f of table) {
    const x = cardPoint(f)!;
    assert.ok(Number.isFinite(x), f.id);
    assert.ok(Number.isFinite(valueAt(curves[cardCurve(f)!], x)), f.id);
  }
  const cos = cards.find((f) => f.id === 'm-trig-b9')!;
  assert.ok(Math.abs(valueAt(curves[cardCurve(cos)!], cardPoint(cos)!) + 0.5) < 1e-10);
});
