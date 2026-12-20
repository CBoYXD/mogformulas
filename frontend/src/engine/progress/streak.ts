import type { SrsMap } from '../../types/curriculum';

const DAY_MS = 86_400_000;

function kyivDayKey(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/** Counts consecutive Kyiv calendar days with at least one reviewed formula (or completed daily). */
export function computeDailyStreak(
  srs: SrsMap,
  nowMs: number,
  dailyDate?: string,
): { streak: number; activeToday: boolean } {
  const days = new Set<string>();
  for (const record of Object.values(srs)) {
    if (record && Number.isFinite(record.lastReviewedAt) && record.lastReviewedAt > 0) {
      days.add(kyivDayKey(record.lastReviewedAt));
    }
  }
  if (dailyDate) days.add(dailyDate);
  const today = kyivDayKey(nowMs);
  const yesterday = kyivDayKey(nowMs - DAY_MS);
  const activeToday = days.has(today);
  if (!activeToday && !days.has(yesterday)) {
    return { streak: 0, activeToday: false };
  }
  let streak = 0;
  let cursor = activeToday ? nowMs : nowMs - DAY_MS;
  while (days.has(kyivDayKey(cursor))) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return { streak, activeToday };
}
