import { createContext, useContext, useSyncExternalStore } from 'react';

export const MotionContext = createContext(true);

const preference = '(prefers-reduced-motion: reduce)';
function subscribe(callback: () => void) {
  const media = window.matchMedia(preference);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const reduce = () => window.matchMedia(preference).matches;

/** Both the OS preference and the player's opt-out apply to automatic motion. */
export function useMotion() {
  const enabled = useContext(MotionContext);
  const reduced = useSyncExternalStore(subscribe, reduce, () => true);
  return enabled && !reduced;
}
