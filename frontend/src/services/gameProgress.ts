import { count, dailyResult, empty, type GameProgress } from '../engine/games/records';
import { notifyProgressChanged } from './progressSync';

const key = (playerId?: string) => 'mogformulas.games.v1.' + (playerId || 'guest');
const changed = 'mogformulas:games-changed';

export function loadGameProgress(playerId?: string): GameProgress {
  try {
    const saved = JSON.parse(
      localStorage.getItem(key(playerId)) ?? 'null',
    ) as Partial<GameProgress> | null;
    if (!saved) return empty();
    return {
      blitz: count(saved.blitz),
      survival: count(saved.survival),
      reactor: count(saved.reactor),
      lab: count(saved.lab),
      daily: saved.daily && dailyResult(saved.daily.date, saved.daily.marks),
    };
  } catch {
    return empty();
  }
}

export function saveGameProgress(
  progress: GameProgress,
  playerId?: string,
  silent = false,
): boolean {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(progress));
    if (!silent) notifyProgressChanged(playerId);
    else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(changed, { detail: 'sync:' + key(playerId) }));
    }
    return true;
  } catch {
    return false;
  }
}

export function resetGameProgress(playerId?: string) {
  try {
    localStorage.removeItem(key(playerId));
  } catch {
    // In private mode the current view may still hold unsaved progress.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(changed, { detail: key(playerId) }));
  }
}

export function watchGameProgress(
  playerId: string | undefined,
  sync: (state: GameProgress) => void,
) {
  const reload = (e: Event) => {
    if (e instanceof CustomEvent && e.detail === key(playerId)) sync(empty());
    if (e instanceof CustomEvent && e.detail === 'sync:' + key(playerId))
      sync(loadGameProgress(playerId));
    if (e instanceof StorageEvent && (!e.key || e.key === key(playerId)))
      sync(loadGameProgress(playerId));
  };
  window.addEventListener(changed, reload);
  window.addEventListener('storage', reload);
  return () => {
    window.removeEventListener(changed, reload);
    window.removeEventListener('storage', reload);
  };
}
