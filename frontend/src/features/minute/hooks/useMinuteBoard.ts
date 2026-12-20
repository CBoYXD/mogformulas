import { useCallback, useEffect, useRef, useState } from 'react';
import { minuteBoard } from '../services/contest';
import type { MinuteBoard } from '../types';

export function useMinuteBoard() {
  const [board, setBoard] = useState<MinuteBoard | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const current = useRef<AbortController | null>(null);
  const reloadBoard = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const response = await minuteBoard(controller.signal);
      if (controller.signal.aborted) return;
      setBoard(response);
      setUnavailable(false);
    } catch {
      if (!controller.signal.aborted) setUnavailable(true);
    }
  }, []);
  useEffect(() => () => current.current?.abort(), []);
  return { board, unavailable, reloadBoard };
}
