import type { BattleFormat, BattleView, MatchSettings, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';

export interface RatingTier {
  key: string;
  name: string;
}

// Mirrors RATING_TIERS in api/src/core/team.py.
const RATING_TIERS: Array<{ minPoints: number; key: string; name: string }> = [
  { minPoints: 1250, key: 'master', name: 'Майстер' },
  { minPoints: 1100, key: 'expert', name: 'Експерт' },
  { minPoints: 1000, key: 'scholar', name: 'Знавець' },
  { minPoints: 0, key: 'novice', name: 'Новачок' },
];

export function ratingTier(points: number): RatingTier {
  const tier = RATING_TIERS.find((candidate) => points >= candidate.minPoints) ?? RATING_TIERS[3];
  return { key: tier.key, name: tier.name };
}

export const FORMAT_LABELS: Record<BattleFormat, string> = {
  blitz: 'Бліц',
  duel: 'Стандарт',
  battle: 'Битва',
};

export const FORMAT_TAGLINES: Record<BattleFormat, string> = {
  blitz: '60 с · на час',
  duel: '8 запитань · 15 с',
  battle: '5 життів · серія ×2',
};

export const FORMAT_RULES: Record<BattleFormat, string> = {
  blitz:
    '60 секунд на спільну серію запитань. Кожен відповідає у своєму темпі: +1 за правильну, 0 за помилку.',
  duel: '8 синхронних запитань. За кожну правильну відповідь — 100 балів. За однакового рахунку — нічия.',
  battle:
    'У кожного 5 життів. Влучання забирає 1 HP, кожна третя правильна відповідь поспіль — 2 HP. До 12 запитань.',
};

export function formatRules(format: BattleFormat) {
  return FORMAT_RULES[format];
}

export const PRACTICE_LABELS: Record<MatchSettings['kind'], string> = {
  custom: 'Власна кімната',
  weakness: 'Слабкі місця',
  bot: 'Бот',
};

export function matchRules(battle: Pick<BattleView, 'format' | 'settings'>) {
  const rules = battle.settings;
  if (!rules) return formatRules(battle.format ?? 'duel');
  if (rules.kind === 'bot') {
    return `${FORMAT_RULES[battle.format ?? 'duel']} Без впливу на рейтинг.`;
  }
  return (
    'Раундів · ' +
    rules.rounds +
    '. Час на відповідь · ' +
    rules.seconds +
    ' с. За кожну правильну відповідь — 100 балів. Рейтинг не змінюється.'
  );
}

export const DUEL_TOPICS_ORDER: DuelTopic[] = [
  'all',
  'formulas',
  'trigonometry',
  'integrals',
  'math',
  'physics',
  'algebra',
  'geometry',
  'mechanics',
  'thermo_electro',
];

export const DUEL_TOPIC_META: Record<
  DuelTopic,
  { label: string; shortLabel: string; weight: number }
> = {
  all: { label: 'Повний курс (мікс)', shortLabel: 'Повний курс', weight: 1.0 },
  formulas: { label: 'Лише формули', shortLabel: 'Формули', weight: 0.65 },
  trigonometry: { label: 'Тригонометрія', shortLabel: 'Тригонометрія', weight: 0.65 },
  integrals: { label: 'Інтеграли', shortLabel: 'Інтеграли', weight: 0.65 },
  math: { label: 'Уся математика', shortLabel: 'Математика', weight: 0.85 },
  physics: { label: 'Уся фізика', shortLabel: 'Фізика', weight: 0.85 },
  algebra: { label: 'Алгебра та аналіз', shortLabel: 'Алгебра', weight: 0.65 },
  geometry: { label: 'Геометрія', shortLabel: 'Геометрія', weight: 0.65 },
  mechanics: { label: 'Механіка', shortLabel: 'Механіка', weight: 0.65 },
  thermo_electro: {
    label: 'Термодинаміка й електрика',
    shortLabel: 'Термо / Електро',
    weight: 0.65,
  },
};

export const DIFFICULTY_META: Record<
  ModeDifficulty,
  { label: string; roundSec: number; weight: number }
> = {
  easy: { label: 'Легка', roundSec: 20, weight: 0.8 },
  medium: { label: 'Середня', roundSec: 15, weight: 1.0 },
  hard: { label: 'Складна', roundSec: 10, weight: 1.15 },
};

export function effectiveEloPct(topic: DuelTopic, difficulty: ModeDifficulty): number {
  return Math.round(DUEL_TOPIC_META[topic].weight * DIFFICULTY_META[difficulty].weight * 100);
}
