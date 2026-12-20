import { useEffect, useState } from 'react';
import { dayKey } from '../engine/games/engine';

const today = () => dayKey(new Date());

/** Daily decks and the contest roll over together, including when a suspended tab returns. */
export function useKyivDay() {
  const [day, change] = useState(today);
  useEffect(() => {
    const rollover = () => change(today());
    const timer = window.setInterval(rollover, 15_000);
    document.addEventListener('visibilitychange', rollover);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', rollover);
    };
  }, []);
  return day;
}
