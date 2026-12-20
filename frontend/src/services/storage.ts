import { idbSet, idbGet } from './indexedStore';
import { learningKey, pinLegacyProgress } from './learningKey';
import type { OfflineSyncItem, PlayerProfile, SrsMap } from '../types/curriculum';
import { STARTING_ONLINE_RATING } from '../engine/scoring';

// These identifiers belong to existing installations, including their unsynced offline progress.
const LS_PROFILE = 'formularium_profile_v2';
const LS_SRS = 'formularium_srs_v1';
const LS_SYNC = 'formularium_sync_queue_v2';

export function createDefaultProfile(): PlayerProfile {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const id = `guest-${Date.now().toString(36)}-${rand}`;
  return {
    id,
    uid: null,
    callsign: `Гравець_${rand}`,
    isAuthenticated: false,
    offlineTotalScore: 0,
    offlineBestScore: 0,
    offlineGamesPlayed: 0,
    offlineTotalCorrect: 0,
    offlineTotalAnswered: 0,
    offlineBestStreak: 0,
    onlineRatingPoints: STARTING_ONLINE_RATING,
    onlineTotalScore: 0,
    onlineWins: 0,
    onlineMatchesPlayed: 0,
    createdAt: Date.now(),
  };
}

export function loadProfileSync(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && parsed.id && parsed.callsign) {
        pinLegacyProgress(parsed.uid);
        return {
          ...createDefaultProfile(),
          ...parsed,
        };
      }
    }
  } catch {
    // ignore
  }
  pinLegacyProgress();
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LS_PROFILE, JSON.stringify(profile));
  } catch {
    // ignore
  }
  void idbSet(LS_PROFILE, profile);
}

export const srsKey = (playerId?: string) => learningKey(LS_SRS, playerId);

export function readSrsCache(playerId?: string): SrsMap | null {
  try {
    const raw = localStorage.getItem(srsKey(playerId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    // Use the IndexedDB backup for a missing or damaged cache.
  }
  return null;
}

export function loadSrsSync(playerId?: string): SrsMap {
  return readSrsCache(playerId) ?? {};
}

export async function saveSrs(srs: SrsMap, playerId?: string): Promise<void> {
  const key = srsKey(playerId);
  try {
    localStorage.setItem(key, JSON.stringify(srs));
  } catch {
    // Retain the IndexedDB copy even if the synchronous cache is full.
  }
  await idbSet(key, srs);
}

export function loadSyncQueue(playerId?: string): OfflineSyncItem[] {
  try {
    const raw = localStorage.getItem(learningKey(LS_SYNC, playerId));
    if (raw) return JSON.parse(raw) as OfflineSyncItem[];
  } catch {
    // ignore
  }
  return [];
}

export async function savedQueue(playerId: string) {
  return idbGet<OfflineSyncItem[]>(learningKey(LS_SYNC, playerId));
}

export function saveSyncQueue(items: OfflineSyncItem[], playerId: string) {
  const key = learningKey(LS_SYNC, playerId);
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore
  }
  return idbSet(key, items);
}

function ownerOf(value: string | null): string | null {
  try {
    const profile = value ? (JSON.parse(value) as PlayerProfile) : null;
    return profile?.uid ?? null;
  } catch {
    return null;
  }
}

/** Storage events are raised in other tabs only. Changes to a player's score are not a sign-out. */
export function onOwnerChanged(endSession: () => void) {
  const onChange = ({ key, oldValue, newValue }: StorageEvent) => {
    if (key === null || (key === LS_PROFILE && ownerOf(oldValue) !== ownerOf(newValue)))
      endSession();
  };
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}
