import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import { cradleControls, modelOrbit, type InteractiveStage } from './modelOrbit';
import { onMobius } from './MobiusScene';
import { useSceneAnimation } from './useSceneAnimation';

type Model = 'cradle' | 'mobius' | 'wave';
type Brush = CanvasRenderingContext2D;
type Point = { x: number; y: number; depth: number };
const turn = 2 * Math.PI;
const scale = (w: number, h: number) => Math.min(w / 350, h / 176);

function sphere(ctx: Brush, x: number, y: number, r: number, gold = true) {
  const paint = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, 0, x, y, r);
  paint.addColorStop(0, '#fff');
  paint.addColorStop(0.33, gold ? '#ffe69f' : '#c9e0ff');
  paint.addColorStop(0.76, gold ? '#e99922' : '#62789c');
  paint.addColorStop(1, gold ? '#8d4605' : '#2c3853');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, turn);
  ctx.fillStyle = paint;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = gold ? '#ffc64e' : '#98b1cf';
  ctx.stroke();
}

function cradle(ctx: Brush, angle: number) {
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#899cb9';
  ctx.beginPath();
  ctx.moveTo(-108, 68);
  ctx.lineTo(-108, -66);
  ctx.lineTo(108, -66);
  ctx.lineTo(108, 68);
  ctx.stroke();
  ctx.fillStyle = '#556783';
  ctx.fillRect(-132, 68, 264, 6);
  for (let i = -2; i <= 2; i++) {
    const a = i === -2 ? Math.min(0, angle) : i === 2 ? Math.max(0, angle) : 0;
    const x = 32 * i + 94 * Math.sin(a);
    const y = -66 + 94 * Math.cos(a);
    ctx.strokeStyle = '#94a7c5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(32 * i, -66);
    ctx.lineTo(x, y);
    ctx.stroke();
    sphere(ctx, x, y, 16, Math.abs(i) === 2);
  }
}

function camera(yaw: number, tilt: number, size: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const a = Math.cos(tilt),
    b = Math.sin(tilt);
  return (x: number, y: number, z: number): Point => {
    const depth = z * c - x * s;
    return { x: size * (x * c + z * s), y: size * (depth * b - y * a), depth: depth * a + y * b };
  };
}

function wave(ctx: Brush, yaw: number, tilt: number, time: number) {
  const project = camera(yaw, tilt, Math.min(33, 77 / (1 + 4.45 * Math.abs(Math.sin(tilt)))));
  const point = (x: number, y: number) => project(x, Math.sin(x) * Math.cos(y), -y);
  ctx.lineWidth = 1.1;
  const gradient = ctx.createLinearGradient(0, -73, 0, 73);
  gradient.addColorStop(0, '#e9a73f');
  gradient.addColorStop(0.47, '#18bdbc');
  gradient.addColorStop(1, '#4174ea');
  ctx.strokeStyle = gradient;
  ctx.beginPath();
  function curve(fixed: number, transpose: boolean) {
    for (let i = -32; i <= 32; i++) {
      const u = (i * Math.PI) / 32;
      const p = transpose ? point(fixed, u) : point(u, fixed);
      if (i === -32) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
  }
  for (let i = -12; i <= 12; i++) {
    curve((i * Math.PI) / 12, false);
    curve((i * Math.PI) / 12, true);
  }
  ctx.stroke();
  ctx.beginPath();
  curve(0, false);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#ffa632';
  ctx.stroke();
  const marker = point(Math.PI * Math.sin(time * 0.66), 0);
  sphere(ctx, marker.x, marker.y, 5);
}

function mobius(ctx: Brush, yaw: number, tilt: number, time: number) {
  const project = camera(yaw, tilt, Math.min(45, 77 / (1 + 3.05 * Math.abs(Math.sin(tilt)))));
  const v = new Vector3();
  function point(t: number, offset: number) {
    onMobius(v, t * turn, offset);
    return project(v.x, v.y, v.z);
  }
  // Sort the strips in camera space so the half twist passes behind the front of the ribbon.
  const strips = Array.from({ length: 96 }, (_, i) => {
    const t = i / 96,
      u = (i + 1) / 96;
    return { t, u, depth: point((t + u) / 2, 0).depth };
  });
  for (const { t, u, depth } of strips.sort((a, b) => a.depth - b.depth)) {
    const front = point(t, 1),
      back = point(t, -1);
    const a = point(u, 1),
      b = point(u, -1);
    ctx.beginPath();
    ctx.moveTo(front.x, front.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(back.x, back.y);
    ctx.closePath();
    ctx.fillStyle = 'hsl(' + (227 + depth * 9) + ' 73% ' + (51 + depth * 7) + '%)';
    ctx.fill();
    ctx.strokeStyle = '#c2daff88';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.beginPath();
    for (const offset of [-0.54, 0.54]) {
      const p = point(t, offset),
        q = point(u, offset);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#ffdc8d';
    ctx.stroke();
  }
  const marker = point(0.09 + time / 5, 0.54);
  sphere(ctx, marker.x, marker.y, 5);
}

interface Props {
  model: Model;
  paused: boolean;
  speed: number;
  ariaLabel: string;
}

/** Orthographic drawings for devices without WebGL, with the same controls and simulation clock. */
export function ProjectedStage({ model, paused, speed, ariaLabel }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { startAnimation } = useSceneAnimation(paused, speed, 32);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    const cleanup: Array<() => void> = [];
    let time = 0;
    const { invalidate, stop } = startAnimation(canvas, (dt) => {
      const { width, height } = canvas;
      ctx.resetTransform();
      ctx.clearRect(0, 0, width, height);
      const ratio = scale(width, height);
      ctx.setTransform(ratio, 0, 0, ratio, width / 2, height / 2);
      if (pendulum) {
        pendulum.advance(dt);
        cradle(ctx, pendulum.angle);
      } else if (orbit) {
        if (!orbit.dragging) time += dt;
        if (model === 'mobius') mobius(ctx, orbit.yaw, 0.36 + orbit.tilt, time);
        else wave(ctx, orbit.yaw + time * 0.13, 0.44 + orbit.tilt, time);
      }
    });
    const stage: InteractiveStage = { canvas, invalidate, onDispose: (f) => cleanup.push(f) };
    const pendulum =
      model === 'cradle'
        ? cradleControls(stage, (dx, _, rect, side) => {
            const distance = (side * dx * rect.width) / scale(rect.width, rect.height) - 64;
            return Math.asin(Math.max(0.05, Math.min(0.91, distance / 94)));
          })
        : null;
    const orbit =
      model === 'cradle'
        ? null
        : model === 'mobius'
          ? modelOrbit(stage, -0.32, -1.65, 1.1)
          : modelOrbit(stage, -0.59, -0.32, 0.9);
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      invalidate();
    });
    resize.observe(canvas);
    return () => {
      stop();
      resize.disconnect();
      cleanup.forEach((dispose) => dispose());
    };
  }, [model, startAnimation]);
  return (
    <canvas
      ref={ref}
      data-renderer="2d"
      className="block h-full w-full outline-none"
      aria-label={ariaLabel}
    />
  );
}
