import type { SrsMap } from '../../../types/curriculum';

// Both stores keep the original, unwrapped SrsMap. Use the latest row per card.
// Two answers can share a timestamp on devices with reduced clock precision.
export function mergeReviews(local: SrsMap, backup: SrsMap | null): SrsMap {
  if (!backup) return local;
  let next = local;
  for (const [id, saved] of Object.entries(backup)) {
    if (!saved || !Number.isFinite(saved.lastReviewedAt)) continue;
    const row = local[id];
    if (
      !row ||
      saved.lastReviewedAt > row.lastReviewedAt ||
      (saved.lastReviewedAt === row.lastReviewedAt &&
        saved.correctCount + saved.wrongCount > row.correctCount + row.wrongCount)
    ) {
      if (next === local) next = { ...local };
      next[id] = saved;
    }
  }
  return next;
}
