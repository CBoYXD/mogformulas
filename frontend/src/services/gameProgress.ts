import {
  BADGE_IDS,
  SKINS,
  count,
  dailyResult,
  empty,
  type GameProgress,
} from '../engine/games/rewards';

const key = (playerId?: string) => 'mogformulas.games.v1.' + (playerId || 'guest');
const changed = 'mogformulas:games-changed';
export function loadGameProgress(playerId?: string): GameProgress {
  try {
    const saved = JSON.parse(
      localStorage.getItem(key(playerId)) ?? 'null',
    ) as Partial<GameProgress> | null;
    if (!saved) return empty();
    const owned = SKINS.filter(
      (id) => id === 'midnight' || (Array.isArray(saved.owned) && saved.owned.includes(id)),
    );
    const badges = BADGE_IDS.filter(
      (id) => Array.isArray(saved.badges) && saved.badges.includes(id),
    );
    return {
      badges,
      badge: saved.badge && badges.includes(saved.badge) ? saved.badge : undefined,
      gold: count(saved.gold),
      owned,
      skin: saved.skin && owned.includes(saved.skin) ? saved.skin : 'midnight',
      blitz: count(saved.blitz),
      survival: count(saved.survival),
      reactor: count(saved.reactor),
      treasure: count(saved.treasure),
      claimedDuels: Array.isArray(saved.claimedDuels)
        ? saved.claimedDuels.filter((id) => typeof id === 'string').slice(-32)
        : undefined,
      lab: count(saved.lab),
      daily: saved.daily && dailyResult(saved.daily.date, saved.daily.marks),
    };
  } catch {
    return empty();
  }
}

export function saveGameProgress(progress: GameProgress, playerId?: string): boolean {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(progress));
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
