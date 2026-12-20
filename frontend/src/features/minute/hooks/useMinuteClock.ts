import { useEffect, useEffectEvent, useState } from 'react';

/** A client countdown only disables input. The server decides when an answer is late. */
export function useMinuteClock(refresh: () => void, busy: boolean) {
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(0);
  const resume = useEffectEvent(() => {
    if (busy) return false;
    refresh();
    return true;
  });

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const ms = Math.max(0, deadline - Date.now());
      setLeft(ms);
      if (ms === 0 && resume()) window.clearInterval(timer);
    }, 150);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function synchronize(remaining: number) {
    setDeadline(remaining ? Date.now() + remaining : 0);
    setLeft(remaining);
  }
  return { left, synchronize };
}
