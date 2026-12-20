import { isWorldMode } from '../../../types/curriculum';
import type { SessionStats } from '../../../engine/scoring';
import type {
  OfflineStats,
  OfflineSyncItem,
  PlayerAccount,
  PlayerProfile,
  SessionType,
  WorldMode,
} from '../../../types/curriculum';

export interface SoloSessionResult extends SessionStats {
  totalScore: number;
  world: WorldMode;
  sessionType: SessionType;
}
export function offlineStatsPatch(stats: OfflineStats): Partial<PlayerProfile> {
  return {
    offlineTotalScore: stats.totalScore,
    offlineBestScore: stats.bestScore,
    offlineGamesPlayed: stats.gamesPlayed,
    offlineTotalCorrect: stats.totalCorrect,
    offlineTotalAnswered: stats.totalAnswered,
    offlineBestStreak: stats.bestStreak,
  };
}

export function accountPatch(account: PlayerAccount): Partial<PlayerProfile> {
  return {
    id: account.uid,
    uid: account.uid,
    username: account.username,
    syncedCounts: { studiedCount: account.studiedCount, masteredCount: account.masteredCount },
    preferredWorld: isWorldMode(account.preferredWorld) ? account.preferredWorld : undefined,
    callsign: account.callsign,
    isAuthenticated: true,
    ...offlineStatsPatch(account.offline),
    onlineRatingPoints: account.online.ratingPoints,
    onlineTotalScore: account.online.totalOnlineScore,
    onlineWins: account.online.wins,
    onlineMatchesPlayed: account.online.matchesPlayed,
  };
}

export function localResult(prev: PlayerProfile, result: SoloSessionResult): PlayerProfile {
  return {
    ...prev,
    offlineTotalScore: prev.offlineTotalScore + result.totalScore,
    offlineBestScore: Math.max(prev.offlineBestScore, result.totalScore),
    offlineGamesPlayed: prev.offlineGamesPlayed + 1,
    offlineTotalCorrect: prev.offlineTotalCorrect + result.correctCount,
    offlineTotalAnswered: prev.offlineTotalAnswered + result.answeredCount,
    offlineBestStreak: Math.max(prev.offlineBestStreak, result.bestStreak),
  };
}

/** Merge both copies by identity. An acknowledged item must never become pending again. */
export function mergeResults(...sources: (OfflineSyncItem[] | null)[]) {
  const merged = new Map<string, OfflineSyncItem>();
  for (const list of sources) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item?.id) continue;
      if (!merged.has(item.id) || item.synced) merged.set(item.id, item);
    }
  }
  return [...merged.values()];
}
