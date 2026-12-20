import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PROGRESS_DIRTY_EVENT,
  clearPendingReset,
  clearProgressDirty,
  deleteAccountProgress,
  isPendingReset,
  isProgressDirty,
  markPendingReset,
  readLastSyncedAt,
  syncAccountProgress,
} from '../../../services/progressSync';
import type { SrsMap } from '../../../types/curriculum';

export type ProgressSyncStatus = 'guest' | 'idle' | 'syncing' | 'synced' | 'offline';

export interface ProgressSyncState {
  status: ProgressSyncStatus;
  dirty: boolean;
  lastSyncedAt: number | null;
  syncNow: () => Promise<void>;
  resetRemote: () => Promise<void>;
}

const DEBOUNCE_MS = 1400;

export function useProgressSync(
  owner: string | null,
  isOnline: boolean,
  onMergeSrs: (remote: SrsMap) => void,
): ProgressSyncState {
  const [status, setStatus] = useState<ProgressSyncStatus>(() =>
    !owner ? 'guest' : !isOnline ? 'offline' : 'idle',
  );
  const [dirty, setDirty] = useState(() =>
    owner ? isProgressDirty(owner) || isPendingReset(owner) : false,
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() =>
    owner ? readLastSyncedAt(owner) : null,
  );
  const inFlight = useRef(false);
  const pendingAgain = useRef(false);
  const timer = useRef<number | null>(null);
  const mergeRef = useRef(onMergeSrs);

  useEffect(() => {
    mergeRef.current = onMergeSrs;
  }, [onMergeSrs]);

  const syncNow = useCallback(async () => {
    if (!owner) return;
    if (inFlight.current) {
      pendingAgain.current = true;
      return;
    }
    inFlight.current = true;
    try {
      do {
        pendingAgain.current = false;
        setStatus('syncing');
        if (isPendingReset(owner)) {
          await deleteAccountProgress(owner);
          clearPendingReset(owner);
          if (!isProgressDirty(owner)) {
            clearProgressDirty(owner);
            setLastSyncedAt(readLastSyncedAt(owner) ?? Date.now());
            setDirty(false);
            setStatus('synced');
            continue;
          }
        }
        const { syncedAt } = await syncAccountProgress(owner, (remote) => {
          if (!isPendingReset(owner)) mergeRef.current(remote);
        });
        if (isPendingReset(owner)) {
          pendingAgain.current = true;
          continue;
        }
        setLastSyncedAt(syncedAt);
        setDirty(isProgressDirty(owner));
        setStatus('synced');
      } while (pendingAgain.current);
    } catch {
      setDirty(isProgressDirty(owner) || isPendingReset(owner));
      setStatus('offline');
    } finally {
      inFlight.current = false;
    }
  }, [owner]);

  const resetRemote = useCallback(async () => {
    if (!owner) return;
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    markPendingReset(owner);
    clearProgressDirty(owner);
    if (inFlight.current) {
      pendingAgain.current = true;
      setDirty(true);
      return;
    }
    inFlight.current = true;
    let shouldSyncAfter = false;
    try {
      setStatus('syncing');
      await deleteAccountProgress(owner);
      clearPendingReset(owner);
      if (isProgressDirty(owner)) {
        shouldSyncAfter = true;
      } else {
        clearProgressDirty(owner);
        setDirty(false);
        setLastSyncedAt(readLastSyncedAt(owner) ?? Date.now());
        setStatus('synced');
      }
    } catch {
      setDirty(true);
      setStatus('offline');
    } finally {
      inFlight.current = false;
    }
    if (shouldSyncAfter || pendingAgain.current) {
      void syncNow();
    }
  }, [owner, syncNow]);

  // Initial pull+merge on sign-in / app mount.
  useEffect(() => {
    if (!owner) return;
    const kick = window.setTimeout(() => void syncNow(), 150);
    return () => window.clearTimeout(kick);
  }, [owner, syncNow]);

  // Debounced upload whenever any local learning store changes.
  useEffect(() => {
    if (!owner) return;
    const onDirty = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (id !== owner) return;
      setDirty(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      timer.current = window.setTimeout(() => {
        timer.current = null;
        void syncNow();
      }, DEBOUNCE_MS);
    };
    const onOnline = () => void syncNow();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncNow();
    };
    window.addEventListener(PROGRESS_DIRTY_EVENT, onDirty);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(PROGRESS_DIRTY_EVENT, onDirty);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [owner, syncNow]);

  return { status, dirty, lastSyncedAt, syncNow, resetRemote };
}
