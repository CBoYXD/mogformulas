import type { CourseProgress } from '../../../engine/progress/lessons';
import type { GameProgress } from '../../../engine/games/records';
import type { SrsMap } from '../../../types/curriculum';
import type { Appearance } from './appearance';

export interface BotMatchLike {
  id: string;
  playedAt: string;
}

export interface ProgressSnapshot<TBot extends BotMatchLike = BotMatchLike> {
  srs: SrsMap;
  courses: CourseProgress;
  games: GameProgress;
  botHistory: TBot[];
  appearance: Partial<Appearance>;
}

export interface ProgressRemoteState<TBot extends BotMatchLike = BotMatchLike>
  extends ProgressSnapshot<TBot> {
  revision: number;
  updatedAt: string | null;
}

export function mergeCourseProgress(local: CourseProgress, remote: CourseProgress): CourseProgress {
  const reviews: CourseProgress['reviews'] = { ...remote.reviews };
  for (const [key, item] of Object.entries(local.reviews ?? {})) {
    const existing = reviews[key];
    if (
      !existing ||
      item.completed > existing.completed ||
      (item.completed === existing.completed && item.passes >= existing.passes)
    ) {
      reviews[key] = item;
    }
  }
  return {
    reviews,
    last: local.last ?? remote.last,
  };
}

function mergeDaily(
  a: GameProgress['daily'],
  b: GameProgress['daily'],
): GameProgress['daily'] {
  if (!a) return b;
  if (!b) return a;
  if (a.date > b.date) return a;
  if (b.date > a.date) return b;
  const aScore = a.marks.filter(Boolean).length;
  const bScore = b.marks.filter(Boolean).length;
  return aScore >= bScore ? a : b;
}

export function mergeGameProgress(local: GameProgress, remote: GameProgress): GameProgress {
  return {
    blitz: Math.max(local.blitz, remote.blitz),
    survival: Math.max(local.survival, remote.survival),
    reactor: Math.max(local.reactor, remote.reactor),
    lab: Math.max(local.lab, remote.lab),
    daily: mergeDaily(local.daily, remote.daily),
  };
}

export function mergeBotHistory<T extends BotMatchLike>(
  local: T[],
  remote: T[],
  maxMatches = 50,
): T[] {
  const byId = new Map<string, T>();
  for (const list of [remote, local]) {
    for (const item of list) {
      if (!item || typeof item.id !== 'string') continue;
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
  }
  return [...byId.values()]
    .sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt))
    .slice(0, maxMatches);
}

export function hasAnyProgress(snapshot: ProgressSnapshot): boolean {
  return (
    Object.keys(snapshot.srs).length > 0 ||
    Object.keys(snapshot.courses.reviews).length > 0 ||
    Boolean(snapshot.courses.last) ||
    snapshot.games.blitz > 0 ||
    snapshot.games.survival > 0 ||
    snapshot.games.reactor > 0 ||
    snapshot.games.lab > 0 ||
    Boolean(snapshot.games.daily) ||
    snapshot.botHistory.length > 0
  );
}
