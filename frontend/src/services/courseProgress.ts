import { withStorageLock } from './storageLock';
import { learningKey } from './learningKey';
import { notifyProgressChanged } from './progressSync';
import type { CourseProgress, Review } from '../engine/progress/lessons';

const KEY = 'mogformulas.courses.v1';
const COURSE_RESET = 'mogformulas:courses-reset';
export function loadProgress(playerId?: string): CourseProgress {
  const empty: CourseProgress = { reviews: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(learningKey(KEY, playerId)) || 'null');
    if (!stored || typeof stored !== 'object') return empty;
    if (
      stored.last &&
      typeof stored.last.topicId === 'string' &&
      typeof stored.last.lessonId === 'string' &&
      ['explain', 'example', 'check', 'formulas'].includes(stored.last.section)
    ) {
      empty.last = {
        topicId: stored.last.topicId,
        lessonId: stored.last.lessonId,
        section: stored.last.section,
        formulaId: typeof stored.last.formulaId === 'string' ? stored.last.formulaId : undefined,
      };
    }
    for (const [key, review] of Object.entries(stored.reviews ?? {})) {
      if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(key) || typeof review !== 'object' || !review) continue;
      const r = review as Review;
      if (
        Number.isFinite(r.due) &&
        Math.abs(r.due) <= 8.64e15 &&
        Number.isFinite(r.completed) &&
        Number.isInteger(r.passes) &&
        r.passes >= 0
      ) {
        empty.reviews[key] = r;
      }
    }
  } catch {
    // Local storage may be blocked or have been edited since the last visit.
  }
  return empty;
}

export function saveProgress(
  progress: CourseProgress,
  playerId?: string,
  silent = false,
): boolean {
  try {
    localStorage.setItem(learningKey(KEY, playerId), JSON.stringify(progress));
    if (!silent) notifyProgressChanged(playerId);
    return true;
  } catch {
    return false;
  }
}

export function resetCourseProgress(playerId?: string) {
  try {
    localStorage.removeItem(learningKey(KEY, playerId));
  } catch {
    /* In-memory progress still resets. */
  }
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent(COURSE_RESET, { detail: { playerId } }));
}

// A tab may have opened before another lesson was finished. Under the profile's
// lock, navigation edits only the bookmark on the latest copy of all reviews.
export function editProgress(edit: (before: CourseProgress) => CourseProgress, playerId?: string) {
  return withStorageLock(learningKey(KEY, playerId), async () => {
    const next = edit(loadProgress(playerId));
    return saveProgress(next, playerId) ? next : null;
  });
}

export function watchCourseProgress(
  playerId: string | undefined,
  changed: (progress: CourseProgress) => void,
  reset: () => void,
) {
  const key = learningKey(KEY, playerId);
  const refresh = (event: StorageEvent) => {
    if (event.key === key) changed(loadProgress(playerId));
  };
  const cleared = (event: Event) => {
    if ((event as CustomEvent).detail?.playerId === playerId) reset();
  };
  window.addEventListener('storage', refresh);
  window.addEventListener(COURSE_RESET, cleared);
  return () => {
    window.removeEventListener('storage', refresh);
    window.removeEventListener(COURSE_RESET, cleared);
  };
}
