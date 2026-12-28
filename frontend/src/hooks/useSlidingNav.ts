import { useLayoutEffect, useRef } from 'react';
import { useMotion } from './useMotion';

/**
 * The marker lives in the selected button, so zoom, wrapping, scrolling and font loading
 * need no resize handlers. Only its visual offset changes during a navigation.
 */
export function useSlidingNav(current: string | undefined) {
  const nav = useRef<HTMLElement>(null);
  const previous = useRef<{ key?: string; marker: HTMLElement | null } | null>(null);
  const animation = useRef<Animation | null>(null);
  const motion = useMotion();

  useLayoutEffect(() => {
    const marker = nav.current?.querySelector<HTMLElement>('[aria-current] > .nav-marker') ?? null;
    const last = previous.current;
    previous.current = { key: current, marker };

    // Read the in-flight position before cancelling, even on a rapid reversal.
    const from =
      motion && last && last.key !== current && last.marker?.isConnected
        ? last.marker.getBoundingClientRect()
        : null;
    animation.current?.cancel();
    animation.current = null;
    if (!marker?.animate || !from?.width) return;
    const to = marker.getBoundingClientRect();
    if (!to.width) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.5) return;

    // Never sweep an underline across the text when compact lesson tabs wrap.
    const wrapped = to.height < 5 && Math.abs(dy) > 4;
    const start = wrapped
      ? { transform: 'scaleX(.65)', opacity: 0 }
      : {
          transform: `translate3d(${dx}px,${dy}px,0) scaleX(${from.width / to.width})`,
          opacity: 1,
        };
    animation.current = marker.animate([start, { transform: 'none', opacity: 1 }], {
      duration: wrapped ? 170 : Math.min(310, 180 + distance * 0.52),
      easing: 'cubic-bezier(.22,.76,.22,1)',
    });
  }, [current, motion]);

  return nav;
}
