import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BattleView } from '../../../types/battle';
import {
  answerBotState,
  botBattleView,
  createBotState,
  tickBotState,
  type BotConfig,
  type BotEngineState,
} from '../engine/botDuel';
import { saveBotMatch } from '../../../services/botHistory';

export function useBotDuel(playerId?: string | null) {
  const [state, setState] = useState<BotEngineState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const savedSeed = useRef<number | null>(null);

  const active = Boolean(state && !state.finished);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setState((prev) => (prev ? tickBotState(prev, current) : null));
    }, 150);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!state || !state.finished || savedSeed.current === state.seed) return;
    savedSeed.current = state.seed;
    saveBotMatch(state, Date.now(), playerId);
  }, [state, playerId]);

  const start = useCallback((config: BotConfig) => {
    const current = Date.now();
    savedSeed.current = null;
    setNow(current);
    setState(createBotState(config, current, Math.floor(Math.random() * 1e9)));
  }, []);

  const answer = useCallback((_roundId: string, choiceId: string) => {
    const current = Date.now();
    setNow(current);
    setState((prev) => (prev ? answerBotState(prev, choiceId, current) : null));
  }, []);

  const leave = useCallback(() => setState(null), []);

  const rematch = useCallback(() => {
    const current = Date.now();
    savedSeed.current = null;
    setNow(current);
    setState((prev) => (prev ? createBotState(prev.config, current, Math.floor(Math.random() * 1e9)) : null));
  }, []);

  const view: BattleView | null = useMemo(
    () => (state ? botBattleView(state, now) : null),
    [state, now],
  );

  return { view, syncedAt: now, start, answer, leave, rematch };
}
