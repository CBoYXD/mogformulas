import type { Curve } from './curve';

const pi = Math.PI;
const halfTurns = Array.from({ length: 9 }, (_, i) => ((i - 4) * pi) / 2);

export function valueAt(curve: Curve, x: number) {
  if (curve.integer && !Number.isInteger(x)) return NaN;
  if (curve.holes?.some(([p]) => Math.abs(p - x) < 1e-9)) return NaN;
  if ((curve.positive && x < 0) || curve.poles?.some((p) => Math.abs(p - x) < 1e-9)) return NaN;
  return curve.evaluate(x);
}

function ticks(min: number, max: number) {
  const unit = (max - min) / 6;
  const scale = 10 ** Math.floor(Math.log10(unit));
  const spacing = scale * ([1, 2, 2.5, 5, 10].find((n) => n * scale >= unit) ?? 10);
  const out: number[] = [];
  for (let i = Math.ceil(min / spacing); i <= Math.floor(max / spacing); i++) out.push(i * spacing);
  return out;
}

export function graphWindow(curve: Curve) {
  const radius = curve.radians ? 2 * pi : 5;
  const min = curve.min ?? (curve.positive ? 0 : -radius);
  const max = curve.max ?? radius;
  const limit = curve.top ?? (curve.radians && !curve.poles ? 2 : curve.positive ? 8 : 5);
  const low = curve.bottom ?? (curve.positive ? 0 : -limit);
  const xTicks = curve.radians ? halfTurns : ticks(min, max);
  const yTicks = ticks(low, limit).filter((n) => n !== 0);
  const X = (v: number) => 32 + (346 * (v - min)) / (max - min);
  const Y = (v: number) => 18 + (200 * (limit - v)) / (limit - low);
  return { min, max, low, limit, xTicks, yTicks, X, Y };
}

export function plotPath(c: Curve, view: ReturnType<typeof graphWindow>) {
  const { min, max, low, limit, X, Y } = view;
  if (c.integer) return '';
  let d = '',
    connected = false;
  const step = (max - min) / 800;
  const samples = Array.from({ length: 801 }, (_, i) => min + step * i);
  // Logarithmic tails need much closer samples than the regular pixel grid.
  // Include the actual pole so even a discontinuity between samples lifts the pen.
  for (const p of c.poles ?? []) {
    if (p < min || p > max) continue;
    samples.push(p);
    for (let i = 1; i <= 6; i++) {
      const gap = step / 10 ** i;
      if (p - gap > min) samples.push(p - gap);
      if (p + gap < max) samples.push(p + gap);
    }
  }
  // A square-root arc can end between regular samples. Draw its closed endpoints too.
  if (c.endpoints) samples.push(...c.endpoints.filter((p) => p >= min && p <= max));
  if (c.poles?.length || c.endpoints?.length) samples.sort((a, b) => a - b);
  for (const x of samples) {
    const v = valueAt(c, x);
    if (!Number.isFinite(v)) {
      connected = false;
      continue;
    }
    d +=
      (connected ? 'L' : 'M') +
      X(x).toFixed(2) +
      ' ' +
      Y(Math.min(limit + 50, Math.max(low - 50, v))).toFixed(2);
    connected = true;
  }
  return d;
}
