import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useGameHotkeys } from '../../../components/useGameHotkeys';
import type { RecordReview } from '../../../engine/progress/review';
import { recordMinute } from '../../../services/battleReview';
import { loadAttempt, startAttempt, submitPick } from '../services/contest';
import type { MinuteState } from '../types';
import { useMinuteClock } from './useMinuteClock';

type Operation = (uid: string, signal: AbortSignal) => Promise<MinuteState | null>;

export function useMinuteAttempt(
  uid: string | null | undefined,
  reloadBoard: () => void,
  record: RecordReview,
) {
  const [state, setState] = useState<MinuteState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(Boolean(uid));
  const pending = useRef<AbortController | null>(null);
  const { left, synchronize } = useMinuteClock(refresh, busy);

  async function send(make: Operation) {
    if (!uid || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const frame = await make(uid, controller.signal);
      if (controller.signal.aborted) return;
      setState(frame);
      synchronize(frame?.prompt ? frame.remainingMs : 0);
      if (!frame?.prompt) reloadBoard();
    } catch (e) {
      if (!controller.signal.aborted) {
        reloadBoard();
        setError(e instanceof Error ? e.message : 'Не вдалося оновити спробу.');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function refresh() {
    if (uid) void send(loadAttempt);
    else reloadBoard();
  }

  const initialize = useEffectEvent(refresh);
  useEffect(() => {
    const start = window.setTimeout(() => initialize(), 0);
    return () => {
      window.clearTimeout(start);
      pending.current?.abort();
      pending.current = null;
    };
  }, []);

  useEffect(() => {
    if (uid && state) recordMinute(state, uid, record);
  }, [uid, state, record]);

  function pick(index: number) {
    if (state?.prompt && left > 0 && !busy)
      void send((id, signal) => submitPick(id, signal, state, index));
  }
  useGameHotkeys((e) => {
    if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && /^[1-4]$/.test(e.key))
      pick(Number(e.key) - 1);
  });

  return { state, left, busy, error, pick, start: () => void send(startAttempt), refresh };
}
