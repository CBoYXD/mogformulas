import { useEffect, useState } from 'react';

/** Client time elapsed since the latest server frame. Re-renders a few times a second for countdowns. */
export function useElapsed(syncedAt: number, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [enabled]);
  return Math.max(0, now - syncedAt);
}
