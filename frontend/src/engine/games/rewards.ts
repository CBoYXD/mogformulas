export const CHESTS = {
  midnight: { title: 'Опівніч', price: 0, body: '#324678', highlight: '#839ace', jewel: '#51cdfd' },
  emerald: { title: 'Малахіт', price: 50, body: '#0c644d', highlight: '#45cfad', jewel: '#8af6b4' },
  amethyst: {
    title: 'Аметист',
    price: 120,
    body: '#703491',
    highlight: '#b97ae0',
    jewel: '#ff96ee',
  },
  sunrise: {
    title: 'Світанок',
    price: 200,
    body: '#9f3543',
    highlight: '#ff9977',
    jewel: '#ffc956',
  },
} as const;

export const BADGES = {
  triangle: { title: 'Трикутник Піфагора', mark: '△', formula: 'm-tri-2', price: 20 },
  circle: { title: 'Коло', mark: 'π', formula: 'm-circ-1', price: 40 },
  angle: { title: 'Подвійний кут', mark: 'α', formula: 'm-trig-a8', price: 80 },
  sum: { title: 'Сума прогресії', mark: 'Σ', formula: 'm-prog-3', price: 100 },
} as const;
export type Badge = keyof typeof BADGES;
export const BADGE_IDS = Object.keys(BADGES) as Badge[];

export type Skin = keyof typeof CHESTS;
export const SKINS = Object.keys(CHESTS) as Skin[];
export const DAILY_LENGTH = 10;
export const POINTS_PER_COIN = 20;
export type BestScore = 'blitz' | 'survival' | 'lab' | 'reactor' | 'treasure';
export type DailyResult = { date: string; correct: number; marks: boolean[] };
export interface GameProgress extends Record<BestScore, number> {
  gold: number;
  skin: Skin;
  owned: Skin[];
  badges: Badge[];
  badge?: Badge;
  daily?: DailyResult;
  /** Reopening the result of an online duel must not credit the wallet again. */
  claimedDuels?: string[];
}

export type Reward =
  | { type: 'record'; game: BestScore; score: number }
  | { type: 'treasure'; score: number; duel?: string }
  | { type: 'gold'; amount: number }
  | { type: 'skin'; skin: Skin }
  | { type: 'badge'; badge: Badge }
  | { type: 'daily'; date: string; marks: boolean[] };

export const empty = (): GameProgress => ({
  gold: 0,
  skin: 'midnight',
  owned: ['midnight'],
  badges: [],
  blitz: 0,
  survival: 0,
  reactor: 0,
  treasure: 0,
  lab: 0,
});
export const count = (value: unknown): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;

export const treasureGold = (score: number) => Math.floor(count(score) / POINTS_PER_COIN);

export function dailyResult(date: string, marks: boolean[]): DailyResult | undefined {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Array.isArray(marks) ||
    marks.length !== DAILY_LENGTH ||
    !marks.every((m) => typeof m === 'boolean')
  )
    return;
  return { date, marks, correct: marks.filter(Boolean).length };
}

export function reward(progress: GameProgress, action: Reward): GameProgress {
  switch (action.type) {
    case 'treasure': {
      const score = count(action.score);
      const claims = progress.claimedDuels ?? [];
      if (!score || (action.duel && claims.includes(action.duel))) return progress;
      return {
        ...progress,
        treasure: Math.max(progress.treasure, score),
        gold: progress.gold + treasureGold(score),
        ...(action.duel ? { claimedDuels: [...claims.slice(-31), action.duel] } : {}),
      };
    }
    case 'record':
      return count(action.score) > progress[action.game]
        ? { ...progress, [action.game]: action.score }
        : progress;
    case 'daily': {
      const daily = dailyResult(action.date, action.marks);
      return daily && (!progress.daily || progress.daily.date < daily.date)
        ? { ...progress, daily }
        : progress;
    }
    case 'gold':
      return { ...progress, gold: progress.gold + count(action.amount) };
    case 'badge': {
      const badge = action.badge;
      if (progress.badges.includes(badge))
        return { ...progress, badge: progress.badge === badge ? undefined : badge };
      const price = BADGES[badge].price;
      if (progress.gold < price) return progress;
      return {
        ...progress,
        badge,
        badges: [...progress.badges, badge],
        gold: progress.gold - price,
      };
    }
    case 'skin': {
      const skin = action.skin;
      if (progress.owned.includes(skin)) return { ...progress, skin };
      if (progress.gold < CHESTS[skin].price) return progress;
      return {
        ...progress,
        skin,
        owned: [...progress.owned, skin],
        gold: progress.gold - CHESTS[skin].price,
      };
    }
  }
}
