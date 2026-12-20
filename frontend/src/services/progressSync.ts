import { accountGuard, request } from './api';
import {
  clearBotHistory,
  loadBotHistory,
  replaceBotHistory,
  type SavedBotMatch,
} from './botHistory';
import {
  loadProgress as loadCourseProgress,
  resetCourseProgress,
  saveProgress as saveCourseProgress,
} from './courseProgress';
import { loadGameProgress, resetGameProgress, saveGameProgress } from './gameProgress';
import { readSrsCache, saveSrs, srsKey } from './storage';
import { idbDelete, idbGet } from './indexedStore';
import { withStorageLock } from './storageLock';
import { decodeAppearance } from '../features/profile/engine/appearance';
import {
  clearAppearance,
  hasSavedAppearance,
  readAppearance,
  saveAppearance,
} from '../features/profile/services/appearance';
import { studyCounts } from '../features/profile/engine/account';
import {
  hasAnyProgress,
  mergeBotHistory,
  mergeCourseProgress,
  mergeGameProgress,
  type ProgressRemoteState,
  type ProgressSnapshot,
} from '../features/profile/engine/progressSync';
import { mergeReviews } from '../features/memory/engine/reconcile';
import type { CourseProgress } from '../engine/progress/lessons';
import type { GameProgress } from '../engine/games/records';
import type { SrsMap } from '../types/curriculum';

export const PROGRESS_DIRTY_EVENT = 'mogformulas:progress-dirty';
export const PROGRESS_SYNCED_EVENT = 'mog:progress-synced';
const DIRTY_KEY = (owner: string) => `mogformulas.progressDirty.v1.${owner}`;
const SYNCED_AT_KEY = (owner: string) => `mogformulas.progressSyncedAt.v1.${owner}`;
const PENDING_RESET_KEY = (owner: string) => `mog_progress_pending_reset_${owner}`;

const pendingMigrations = new Map<string, Promise<boolean>>();

export function markProgressDirty(owner: string): void {
  if (!owner || owner === 'guest') return;
  try {
    localStorage.setItem(DIRTY_KEY(owner), '1');
  } catch {
    // ignore storage errors
  }
}

export function clearProgressDirty(owner: string): void {
  try {
    localStorage.removeItem(DIRTY_KEY(owner));
  } catch {
    // ignore storage errors
  }
}

export function notifyProgressChanged(playerId?: string | null): void {
  const id = playerId || 'guest';
  if (id !== 'guest') {
    markProgressDirty(id);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROGRESS_DIRTY_EVENT, { detail: id }));
  }
}

export function isProgressDirty(owner: string): boolean {
  try {
    return localStorage.getItem(DIRTY_KEY(owner)) === '1';
  } catch {
    return false;
  }
}

export function markPendingReset(owner: string): void {
  if (!owner || owner === 'guest') return;
  try {
    localStorage.setItem(PENDING_RESET_KEY(owner), '1');
  } catch {
    // ignore storage errors
  }
}

export function clearPendingReset(owner: string): void {
  try {
    localStorage.removeItem(PENDING_RESET_KEY(owner));
  } catch {
    // ignore storage errors
  }
}

export function isPendingReset(owner: string): boolean {
  try {
    return localStorage.getItem(PENDING_RESET_KEY(owner)) === '1';
  } catch {
    return false;
  }
}

export function readLastSyncedAt(owner: string): number | null {
  try {
    const raw = localStorage.getItem(SYNCED_AT_KEY(owner));
    const num = raw ? Number(raw) : NaN;
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeSyncedMeta(owner: string, timestampMs: number, clearDirty: boolean): void {
  try {
    if (clearDirty) localStorage.removeItem(DIRTY_KEY(owner));
    localStorage.setItem(SYNCED_AT_KEY(owner), String(timestampMs));
  } catch {
    // ignore storage errors
  }
}

async function readFullSrs(playerId: string): Promise<SrsMap> {
  const local = readSrsCache(playerId) ?? {};
  try {
    const backup = await idbGet<SrsMap>(srsKey(playerId));
    return mergeReviews(local, backup ?? null);
  } catch {
    return local;
  }
}

export async function collectLocalSnapshot(
  playerId: string,
): Promise<ProgressSnapshot<SavedBotMatch>> {
  const srs = await readFullSrs(playerId);
  return {
    srs,
    courses: loadCourseProgress(playerId),
    games: loadGameProgress(playerId),
    botHistory: loadBotHistory(playerId),
    appearance: readAppearance(playerId),
  };
}

function applyRemoteCourse(owner: string, remote?: Partial<CourseProgress>): void {
  if (!remote || typeof remote !== 'object') return;
  const current = loadCourseProgress(owner);
  const normalized: CourseProgress = {
    reviews: (remote.reviews && typeof remote.reviews === 'object'
      ? remote.reviews
      : {}) as CourseProgress['reviews'],
    last: remote.last,
  };
  const merged = mergeCourseProgress(current, normalized);
  saveCourseProgress(merged, owner, true);
}

function applyRemoteGames(owner: string, remote?: Partial<GameProgress>): void {
  if (!remote || typeof remote !== 'object') return;
  const current = loadGameProgress(owner);
  const normalized: GameProgress = {
    blitz: typeof remote.blitz === 'number' ? remote.blitz : 0,
    survival: typeof remote.survival === 'number' ? remote.survival : 0,
    reactor: typeof remote.reactor === 'number' ? remote.reactor : 0,
    lab: typeof remote.lab === 'number' ? remote.lab : 0,
    daily: remote.daily ?? undefined,
  };
  const merged = mergeGameProgress(current, normalized);
  saveGameProgress(merged, owner, true);
}

function applyRemoteBotHistory(owner: string, remote?: SavedBotMatch[]): void {
  if (!Array.isArray(remote)) return;
  const current = loadBotHistory(owner);
  replaceBotHistory(mergeBotHistory(current, remote), owner);
}

function applyRemoteAppearance(owner: string, remote?: Record<string, unknown>): void {
  if (!remote || Object.keys(remote).length === 0) return;
  saveAppearance(owner, decodeAppearance(remote), true);
}

export function applyRemoteSnapshot(
  owner: string,
  state: Partial<ProgressRemoteState<SavedBotMatch>>,
  onMergeSrs?: (remote: SrsMap) => void,
): void {
  if (state.srs && typeof state.srs === 'object') {
    onMergeSrs?.(state.srs);
  }
  applyRemoteCourse(owner, state.courses);
  applyRemoteGames(owner, state.games);
  applyRemoteBotHistory(owner, state.botHistory);
  applyRemoteAppearance(owner, state.appearance as Record<string, unknown>);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROGRESS_SYNCED_EVENT, { detail: owner }));
  }
}

function removeGuestStorageSync(): void {
  try {
    localStorage.removeItem(srsKey('guest'));
    localStorage.removeItem(DIRTY_KEY('guest'));
    localStorage.removeItem(SYNCED_AT_KEY('guest'));
    localStorage.removeItem(PENDING_RESET_KEY('guest'));
  } catch {
    // ignore storage errors
  }
  resetCourseProgress('guest');
  resetGameProgress('guest');
  clearBotHistory('guest');
  clearAppearance('guest');
}

export async function clearLocalGuestProgress(): Promise<void> {
  removeGuestStorageSync();
  await withStorageLock(srsKey('guest'), async () => {
    try {
      localStorage.removeItem(srsKey('guest'));
    } catch {
      // ignore storage errors
    }
    await idbDelete(srsKey('guest'));
  });
}

/**
 * Merges local guest progress into the signed-in account's local stores and wipes guest stores.
 * Synchronous localStorage migration happens before any await so newly mounted hooks read the
 * merged state immediately, while IndexedDB reconciliation completes before cloud sync runs.
 */
export function migrateGuestProgressToAccount(owner: string): Promise<boolean> {
  if (!owner || owner === 'guest') return Promise.resolve(false);
  const existing = pendingMigrations.get(owner);
  if (existing) return existing;

  const guestSrsCache = readSrsCache('guest') ?? {};
  const guestCourses = loadCourseProgress('guest');
  const guestGames = loadGameProgress('guest');
  const guestBots = loadBotHistory('guest');
  const guestHasAppearance = hasSavedAppearance('guest');
  const guestAppearance = guestHasAppearance ? readAppearance('guest') : null;

  const hadSyncProgress =
    hasAnyProgress({
      srs: guestSrsCache,
      courses: guestCourses,
      games: guestGames,
      botHistory: guestBots,
      appearance: guestAppearance ?? {},
    }) || guestHasAppearance;

  if (hadSyncProgress) {
    if (Object.keys(guestSrsCache).length > 0) {
      const mergedSrs = mergeReviews(readSrsCache(owner) ?? {}, guestSrsCache);
      try {
        localStorage.setItem(srsKey(owner), JSON.stringify(mergedSrs));
      } catch {
        // ignore storage errors; async IDB write still persists
      }
    }
    if (Object.keys(guestCourses.reviews).length > 0 || guestCourses.last) {
      saveCourseProgress(mergeCourseProgress(loadCourseProgress(owner), guestCourses), owner, true);
    }
    if (
      guestGames.blitz > 0 ||
      guestGames.survival > 0 ||
      guestGames.reactor > 0 ||
      guestGames.lab > 0 ||
      guestGames.daily
    ) {
      saveGameProgress(mergeGameProgress(loadGameProgress(owner), guestGames), owner, true);
    }
    if (guestBots.length > 0) {
      replaceBotHistory(mergeBotHistory(loadBotHistory(owner), guestBots), owner);
    }
    if (guestAppearance && !hasSavedAppearance(owner)) {
      saveAppearance(owner, guestAppearance, true);
    }
    markProgressDirty(owner);
    removeGuestStorageSync();
  }

  const task = (async () => {
    try {
      const guestIdb = await withStorageLock(srsKey('guest'), () =>
        idbGet<SrsMap>(srsKey('guest')),
      );
      const fullGuestSrs = mergeReviews(guestSrsCache, guestIdb ?? null);
      const hasSrs = Object.keys(fullGuestSrs).length > 0;
      const hadIdbSrs = Boolean(guestIdb && Object.keys(guestIdb).length > 0);
      if (hasSrs) {
        await withStorageLock(srsKey(owner), async () => {
          const ownerLocal = readSrsCache(owner) ?? {};
          const ownerIdb = await idbGet<SrsMap>(srsKey(owner));
          const merged = mergeReviews(mergeReviews(ownerLocal, ownerIdb ?? null), fullGuestSrs);
          await saveSrs(merged, owner);
        });
        markProgressDirty(owner);
      }
      if (hadSyncProgress || hadIdbSrs) {
        await clearLocalGuestProgress();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(PROGRESS_SYNCED_EVENT, { detail: owner }));
        }
        return true;
      }
      return false;
    } finally {
      pendingMigrations.delete(owner);
    }
  })();

  pendingMigrations.set(owner, task);
  return task;
}

export async function syncAccountProgress(
  owner: string,
  onMergeSrs: (remote: SrsMap) => void,
  extraSnapshot?: ProgressSnapshot<SavedBotMatch>,
): Promise<{ syncedAt: number; state: ProgressRemoteState<SavedBotMatch> }> {
  const migration = pendingMigrations.get(owner);
  if (migration) await migration;

  const local = await collectLocalSnapshot(owner);
  const mergedSrs = extraSnapshot ? mergeReviews(local.srs, extraSnapshot.srs) : local.srs;
  const mergedCourses = extraSnapshot
    ? mergeCourseProgress(local.courses, extraSnapshot.courses)
    : local.courses;
  const mergedGames = extraSnapshot
    ? mergeGameProgress(local.games, extraSnapshot.games)
    : local.games;
  const mergedBots = extraSnapshot
    ? mergeBotHistory(local.botHistory, extraSnapshot.botHistory)
    : local.botHistory;
  const counts = studyCounts(mergedSrs, Date.now());

  const state = await request<ProgressRemoteState<SavedBotMatch>>('/progress/sync', {
    method: 'POST',
    headers: accountGuard(owner),
    cache: 'no-store',
    body: JSON.stringify({
      srs: mergedSrs,
      courses: mergedCourses,
      games: mergedGames,
      botHistory: mergedBots,
      appearance: local.appearance,
      studiedCount: counts.studiedCount,
      masteredCount: counts.masteredCount,
    }),
  });

  if (isPendingReset(owner)) {
    return { syncedAt: Date.now(), state };
  }

  applyRemoteSnapshot(owner, state, onMergeSrs);

  const syncedAt = state.updatedAt ? Date.parse(state.updatedAt) || Date.now() : Date.now();
  writeSyncedMeta(owner, syncedAt, true);
  return { syncedAt, state };
}

export async function deleteAccountProgress(owner: string): Promise<void> {
  await request<void>('/progress', {
    method: 'DELETE',
    headers: accountGuard(owner),
  });
  try {
    localStorage.setItem(SYNCED_AT_KEY(owner), String(Date.now()));
  } catch {
    // ignore storage errors
  }
}
