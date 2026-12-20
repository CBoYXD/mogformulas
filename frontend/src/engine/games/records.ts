/** Local personal bests for solo training modes (no coins, skins or shop). */
export const DAILY_LENGTH = 10;

export type BestScore = 'blitz' | 'survival' | 'reactor' | 'lab';
export interface DailyResult {
  date: string;
  marks: boolean[];
  correct: number;
}

export interface GameProgress {
  blitz: number;
  survival: number;
  reactor: number;
  lab: number;
  daily?: DailyResult;
}

export type Reward =
  | { type: 'record'; game: BestScore; score: number }
  | { type: 'daily'; date: string; marks: boolean[] };

export const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

export const empty = (): GameProgress => ({
  blitz: 0,
  survival: 0,
  reactor: 0,
  lab: 0,
});

export function dailyResult(date: unknown, marks: unknown): DailyResult | undefined {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  if (!Array.isArray(marks) || marks.length !== DAILY_LENGTH) return undefined;
  if (!marks.every((m) => typeof m === 'boolean')) return undefined;
  return { date, marks: [...marks], correct: marks.filter(Boolean).length };
}

export function reward(current: GameProgress, action: Reward): GameProgress {
  if (action.type === 'record') {
    const value = count(action.score);
    if (value <= current[action.game]) return current;
    return { ...current, [action.game]: value };
  }
  const result = dailyResult(action.date, action.marks);
  if (!result || current.daily?.date === result.date) return current;
  return { ...current, daily: result };
}
