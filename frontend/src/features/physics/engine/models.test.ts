import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acceleratedMotion,
  fallingBody,
  leverMoments,
  oppositeForces,
  rulerReading,
  waveMotion,
} from './mechanics';
import { fieldProjection, heatedResistor, inverseSquare, resistorCircuit } from './electricity';
import { waterHeating, gasPressure } from './thermal';
import { thinLens } from './optics';
import { nucleiRemaining } from './decay';

test('motion, force and equilibrium keep directions and signed areas', () => {
  assert.deepEqual(acceleratedMotion(3, -2, 4), { speed: -5, displacement: -4 });
  assert.deepEqual(oppositeForces(8, 4, 2), { total: -4, acceleration: -2 });
  assert.equal(leverMoments(4, 3, 8).delta, 0);
  for (let h = 0; h <= 10; h++) assert.equal(fallingBody(2, h).total, 200);
  assert.equal(rulerReading(8, 8).value, 30);
});

test('field directions, inverse squares and resistor networks keep physical limits', () => {
  assert.equal(fieldProjection(180, false).fraction, -1);
  assert.equal(fieldProjection(90, true).fraction, 1);
  assert.deepEqual(inverseSquare(4, false, true), { opposed: false, ratio: 1 / 16 });
  assert.equal(inverseSquare(4, true, true).opposed, true);
  assert.equal(resistorCircuit(12, 6, 'series').equivalent, 9);
  assert.equal(resistorCircuit(12, 6, 'single').power, 24);
  assert.deepEqual(resistorCircuit(12, 6, 'parallel'), { equivalent: 2, current: 6, power: 72 });
  assert.deepEqual(heatedResistor(10, 50), { resistance: 12, percent: 20 });
});

test('thermal, wave, optics and decay labs agree with their independent predictions', () => {
  assert.equal(gasPressure(2, 300), 2 * gasPressure(4, 300));
  assert.equal(waterHeating(2, 20).heatKJ, 168);
  const wave = waveMotion(3, 0.25);
  assert.equal(wave.wavelength, 4);
  assert.equal(wave.amplitudeAt(0), -1);
  assert.equal(wave.amplitudeAt(2), 1);
  assert.deepEqual(thinLens(8, 1.25), { distance: 10, image: 40, magnification: 4 });
  assert.deepEqual(nucleiRemaining(128, 7), { count: 1, percent: 100 / 128 });
});
