import { useState, useEffect, useCallback, useRef } from 'react';
import { ApiRequestError } from '../../../services/api';
import { useCompetition } from './useCompetition';
import type { Comparison } from '../../../types/competition';

type Reader<T> = (signal: AbortSignal) => Promise<T>;
type Result<T> = { read: Reader<T>; revision: number; refreshKey?: string } & (
  { data: T; error?: undefined } | { error: string; data?: undefined }
);
export interface RequestState<T> {
  data?: T;
  error?: string;
  busy: boolean;
  refresh: () => void;
}

function errorText(error: unknown) {
  return error instanceof ApiRequestError
    ? error.message
    : 'Не вдалося зв’язатися із сервером. Перевірте інтернет і спробуйте ще раз.';
}

/** A new account or selected opponent never inherits a stale response from another request. */
export function useCompetitionData<T>(
  read: Reader<T>,
  enabled = true,
  refreshKey?: string,
): RequestState<T> {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    read(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ read, revision, refreshKey, data });
      },
      (error) => {
        if (!controller.signal.aborted)
          setResult({ read, revision, refreshKey, error: errorText(error) });
      },
    );
    return () => controller.abort();
  }, [read, revision, enabled, refreshKey]);
  const refresh = useCallback(() => setRevision((n) => n + 1), []);
  const current = result?.read === read ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    busy: current?.revision !== revision || current.refreshKey !== refreshKey,
    refresh,
  };
}

export function useComparison(uid: string, weakFormulaIds: string[]): RequestState<Comparison> {
  const competition = useCompetition();
  const read = useCallback(
    (signal: AbortSignal) => competition.compare(signal, uid),
    [competition, uid],
  );
  // Refresh mutual weaknesses in place, keeping this opponent's scores on screen.
  return useCompetitionData(read, true, weakFormulaIds.join(','));
}

export function useChange(refresh: () => void) {
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  async function run(change: () => Promise<void>, message: string) {
    if (locked.current) return false;
    locked.current = true;
    setPending(true);
    setNotice(undefined);
    try {
      await change();
      setNotice({ text: message, error: false });
      refresh();
      return true;
    } catch (error) {
      setNotice({ text: errorText(error), error: true });
      return false;
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return { run, pending, notice };
}
