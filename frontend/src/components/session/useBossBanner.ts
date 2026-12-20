import { useEffect, useState } from 'react';
import { soundEngine } from '../../services/sound';
import type { GameTask } from '../../types/curriculum';
import { BOSS_BANNER_MS } from './constants';

/** Flashes the boss banner when the first task of a boss streak starts. */
export function useBossBanner(tasks: GameTask[], index: number, finished: boolean): boolean {
  const [dismissed, setDismissed] = useState<GameTask>();
  const currentTask = tasks[index];
  const first = currentTask?.isBoss && (index === 0 || !tasks[index - 1]?.isBoss);
  const visible = Boolean(first && !finished && currentTask !== dismissed);

  useEffect(() => {
    if (!visible) return;
    soundEngine.playBossStart();
    const timer = setTimeout(() => setDismissed(currentTask), BOSS_BANNER_MS);
    return () => clearTimeout(timer);
  }, [currentTask, visible]);

  return visible;
}
