import type { BattleFormat, BattleView, MatchSettings, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';

export interface RatingTier {
  key: string;
  name: string;
}

// Mirrors RATING_TIERS in api/src/core/team.py. Used only to label a player's own rating before a battle.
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
  duel: '1 на 1',
  race: 'Гонка',
  battle: 'Битва',
  sudden: 'До помилки',
};

export const FORMAT_RULES: Record<BattleFormat, string> = {
  duel: '8 запитань. Перемагає той, хто набере більше балів за точність і швидкість.',
  race: 'Перемагає перший із 15 правильними відповідями. Після 25 запитань порівнюємо рахунок.',
  battle:
    'У кожного 5 життів. Влучання забирає одне, кожна третя правильна відповідь поспіль — два. До 12 запитань. Перемагає той, хто завдав більше шкоди.',
  sudden:
    'Перша правильна відповідь за помилки суперника вирішує матч. Якщо після 8 запитань рахунок рівний, оголошуємо нічию.',
};

export function formatRules(format: BattleFormat, mode?: string) {
  if (format === 'duel' && mode === 'treasure')
    return 'Грайте у своєму темпі. Кожні 3 правильні відповіді відкривають 10 секунд збору. За 2 хвилини перемагає той, хто збере більше балів.';
  if (format === 'duel' && mode === 'classic')
    return '8 запитань. За кожну правильну відповідь — 100 балів незалежно від швидкості. За однакового рахунку — нічия.';
  return FORMAT_RULES[format];
}

export const PRACTICE_LABELS: Record<MatchSettings['kind'], string> = {
  custom: 'Власна кімната',
  weakness: 'Слабкі місця',
  ghost: 'Привид',
};

export function matchRules(battle: Pick<BattleView, 'format' | 'mode' | 'settings'>) {
  const rules = battle.settings;
  if (!rules) return formatRules(battle.format ?? 'duel', battle.mode ?? 'classic');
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
