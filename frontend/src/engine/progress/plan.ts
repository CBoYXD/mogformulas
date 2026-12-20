import { CORE_FORMULA_MAP, STUDY_CARDS } from '../../data/curatedCatalog';
import { getFormulaPriority } from '../srs';
import type { SrsMap } from '../../types/curriculum';

export type Plan = { goal: number; topic: string };

export function localDay(time: number, offset = 0) {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getTime();
}
export function activity(srs: SrsMap, now: number) {
  const days = Array.from({ length: 7 }, (_, i) => ({
    at: localDay(now, i - 6),
    total: 0,
    correct: 0,
  }));
  const byDay = new Map(days.map((d) => [d.at, d]));
  for (const s of Object.values(srs)) {
    for (const answer of s.daily ?? []) {
      const day = byDay.get(localDay(answer.at));
      if (day) {
        day.total += answer.total;
        day.correct += answer.correct;
      }
    }
  }
  return days;
}
export function dailyPlan(plan: Plan, srs: SrsMap, now: number) {
  const start = localDay(now);
  // Start with the main exam material. Any extra card studied in a course is also due for review.
  const pool = STUDY_CARDS.filter((f) =>
    plan.topic ? f.topicId === plan.topic : CORE_FORMULA_MAP[f.id] || srs[f.id],
  );
  const done = pool.filter((f) => srs[f.id]?.lastReviewedAt >= start);
  const goal = Math.min(plan.goal, pool.length);
  const pending = pool
    .filter((f) => !(srs[f.id]?.lastReviewedAt >= start))
    .sort((a, b) => getFormulaPriority(srs[b.id], now) - getFormulaPriority(srs[a.id], now));
  return { goal, done: done.length, pending: pending.slice(0, Math.max(0, goal - done.length)) };
}
