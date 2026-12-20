import { useEffect, useRef, useState } from 'react';
import { loadGameProgress, saveGameProgress, watchGameProgress } from '../../services/gameProgress';
import { reward, type Reward } from '../../engine/games/records';

export function useWallet(playerId?: string) {
  const [progress, setProgress] = useState(() => loadGameProgress(playerId));
  const latest = useRef(progress);
  const [volatile, setVolatile] = useState(false);
  useEffect(
    () =>
      watchGameProgress(playerId, (next) => {
        latest.current = next;
        setProgress(next);
      }),
    [playerId],
  );

  function grant(action: Reward) {
    const next = reward(latest.current, action);
    if (next === latest.current) return;
    latest.current = next;
    setVolatile(!saveGameProgress(next, playerId));
    setProgress(next);
  }

  return { progress, volatile, grant };
}

export type Wallet = ReturnType<typeof useWallet>;
