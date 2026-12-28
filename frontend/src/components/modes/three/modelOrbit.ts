import { MathUtils } from 'three';
import type { ThreeStageContext } from './ThreeStage';
import { Pendulum } from './pendulum';

export type InteractiveStage = Pick<ThreeStageContext, 'canvas' | 'invalidate' | 'onDispose'>;

/** Drag rotates the object in world space, independent of its automatic motion. */
export function modelOrbit(stage: InteractiveStage, initialYaw: number, min = -0.9, max = 0.9) {
  const { canvas } = stage;
  let drag: PointerEvent | null = null;
  const orbit = {
    yaw: initialYaw,
    tilt: 0,
    get dragging() {
      return drag !== null;
    },
  };
  const start = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  const move = (e: PointerEvent) => {
    if (drag?.pointerId !== e.pointerId) return;
    orbit.yaw += (e.clientX - drag.clientX) * 0.012;
    orbit.tilt = MathUtils.clamp(orbit.tilt + (e.clientY - drag.clientY) * 0.009, min, max);
    drag = e;
    stage.invalidate();
  };
  const release = (e: PointerEvent) => {
    if (e.pointerId === drag?.pointerId) drag = null;
  };
  const rotateWithKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') orbit.yaw -= 0.16;
    else if (event.key === 'ArrowRight') orbit.yaw += 0.16;
    else if (event.key === 'ArrowUp') orbit.tilt = Math.max(min, orbit.tilt - 0.12);
    else if (event.key === 'ArrowDown') orbit.tilt = Math.min(max, orbit.tilt + 0.12);
    else return;
    event.preventDefault();
    stage.invalidate();
  };
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown');
  canvas.addEventListener('keydown', rotateWithKey);
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', release);
  stage.onDispose(() => {
    canvas.removeEventListener('keydown', rotateWithKey);
    canvas.removeEventListener('pointerdown', start);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('lostpointercapture', release);
  });
  return orbit;
}

/** Map the same drag and keyboard gestures into either camera's coordinates. */
export function cradleControls(
  stage: InteractiveStage,
  getAngle: (dx: number, clientY: number, rect: DOMRect, side: number) => number | undefined,
) {
  const { canvas } = stage;
  const motion = new Pendulum();
  let pointer: number | null = null;
  let side = 1;
  const drag = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = (e.clientX - rect.left) / rect.width - 0.5;
    if (e.type === 'pointerdown') {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      side = dx > 0 ? 1 : -1;
    }
    if (e.pointerId !== pointer) return;
    const angle = getAngle(dx, e.clientY, rect, side);
    if (angle === undefined) return;
    motion.lift(side * angle);
    stage.invalidate();
  };
  const release = () => {
    pointer = null;
    motion.held = false;
  };
  const liftWithKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || pointer !== null) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    motion.lift(event.key === 'ArrowLeft' ? -0.98 : 0.98);
    motion.held = false;
    stage.invalidate();
  };
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
  canvas.addEventListener('keydown', liftWithKey);
  canvas.addEventListener('pointerdown', drag);
  canvas.addEventListener('pointermove', drag);
  canvas.addEventListener('lostpointercapture', release);
  stage.onDispose(() => {
    canvas.removeEventListener('keydown', liftWithKey);
    canvas.removeEventListener('pointerdown', drag);
    canvas.removeEventListener('pointermove', drag);
    canvas.removeEventListener('lostpointercapture', release);
  });
  return motion;
}
