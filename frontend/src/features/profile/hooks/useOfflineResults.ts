import { useEffect, useCallback, type Dispatch, type SetStateAction } from 'react';
import type { PlayerProfile } from '../../../types/curriculum';
import { useLatest } from '../../../hooks/useLatest';
import { localResult, offlineStatsPatch, type SoloSessionResult } from '../engine/offline';
import { enqueue, synchronize } from '../services/results';

export function useOfflineResults(
  profile: PlayerProfile,
  setProfile: Dispatch<SetStateAction<PlayerProfile>>,
) {
  const owner = profile.isAuthenticated ? profile.uid : null;
  const active = useLatest(owner);
  const flushOfflineQueue = useCallback(async () => {
    // Even after a successful login, LAN-only browsers can report navigator.onLine=false.
    // synchronize retains unacknowledged items if the API really is unreachable.
    if (!owner) return;
    const stats = await synchronize(owner, () => active.current === owner);
    if (stats)
      setProfile((current) =>
        current.uid === owner ? { ...current, ...offlineStatsPatch(stats) } : current,
      );
  }, [owner, active, setProfile]);

  useEffect(() => {
    if (!owner) return;
    const task = window.setTimeout(() => void flushOfflineQueue(), 0);
    return () => window.clearTimeout(task);
  }, [flushOfflineQueue, owner]);

  const recordSoloSession = useCallback(
    (result: SoloSessionResult) => {
      const id = owner || 'guest';
      setProfile((current) =>
        (current.uid ?? 'guest') === id ? localResult(current, result) : current,
      );
      if (owner || result.totalScore > 0) void enqueue(id, result).then(flushOfflineQueue);
    },
    [owner, setProfile, flushOfflineQueue],
  );
  return { flushOfflineQueue, recordSoloSession };
}
