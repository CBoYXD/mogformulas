import { useCallback, useEffect, useRef } from 'react';

type Paint = (step: number, elapsed: number, frameMs: number, dirty: boolean) => void;

/** The WebGL and 2D renderers both sleep off screen. Input can request a frame even on pause. */
export function useSceneAnimation(paused: boolean, speed: number, fps: number) {
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => {
    pausedRef.current = paused;
    speedRef.current = speed;
    wake.current?.();
  }, [paused, speed]);

  const startAnimation = useCallback(
    (target: HTMLElement, paint: Paint) => {
      let visible = false;
      let dirty = true;
      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      function schedule() {
        if (!rafId && visible && !document.hidden && (dirty || !pausedRef.current))
          rafId = requestAnimationFrame(loop);
      }
      function invalidate() {
        dirty = true;
        schedule();
      }
      function resume() {
        lastTime = performance.now();
        schedule();
      }
      function loop(now: number) {
        rafId = 0;
        if (!visible || document.hidden || (pausedRef.current && !dirty)) return;
        const frameMs = now - lastTime;
        if (frameMs < 1000 / fps && !dirty) return schedule();
        lastTime = now;
        const dt = Math.max(0, Math.min(frameMs / 1000, 0.1));
        const step = pausedRef.current ? 0 : dt * speedRef.current;
        elapsed += step;
        const requested = dirty;
        dirty = false;
        paint(step, elapsed, frameMs, requested);
        schedule();
      }
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        resume();
      });
      observer.observe(target);
      wake.current = resume;
      document.addEventListener('visibilitychange', resume);
      return {
        invalidate,
        stop() {
          wake.current = null;
          visible = false;
          document.removeEventListener('visibilitychange', resume);
          cancelAnimationFrame(rafId);
          observer.disconnect();
        },
      };
    },
    [fps],
  );
  return { startAnimation, pausedRef };
}
