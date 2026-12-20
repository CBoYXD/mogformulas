import type { Rng } from '../../../engine/prng';

export type TreasureTroveKind =
  | 'coin'
  | 'emerald'
  | 'sapphire'
  | 'crown'
  | 'golden_skull'
  | 'trash_can'
  | 'trash_boot'
  | 'trash_rock';

export interface TreasureTroveItem {
  id: string;
  kind: TreasureTroveKind;
  labelUk: string;
  points: number;
  isTrash: boolean;
  colorHex: string;
  size: number;
}

export interface TreasureTroveConfig {
  durationSec: number;
  spawnIntervalMs: number;
  fallSpeed: number;
  trashChance: number;
}

export const TREASURE_TROVE_DIFFICULTY: Record<'easy' | 'medium' | 'hard', TreasureTroveConfig> = {
  easy: { durationSec: 10, spawnIntervalMs: 620, fallSpeed: 1.55, trashChance: 0.24 },
  medium: { durationSec: 8, spawnIntervalMs: 480, fallSpeed: 2.05, trashChance: 0.34 },
  hard: { durationSec: 7, spawnIntervalMs: 360, fallSpeed: 2.65, trashChance: 0.44 },
};

const TROVE_TREASURES: ReadonlyArray<Omit<TreasureTroveItem, 'id'>> = [
  {
    kind: 'coin',
    labelUk: 'Золота монета',
    points: 15,
    isTrash: false,
    colorHex: '#FACC15',
    size: 0.26,
  },
  {
    kind: 'coin',
    labelUk: 'Золота монета',
    points: 15,
    isTrash: false,
    colorHex: '#FACC15',
    size: 0.26,
  },
  {
    kind: 'emerald',
    labelUk: 'Смарагд',
    points: 30,
    isTrash: false,
    colorHex: '#10B981',
    size: 0.28,
  },
  {
    kind: 'sapphire',
    labelUk: 'Сапфір',
    points: 35,
    isTrash: false,
    colorHex: '#38BDF8',
    size: 0.28,
  },
  { kind: 'crown', labelUk: 'Корона', points: 45, isTrash: false, colorHex: '#F59E0B', size: 0.32 },
  {
    kind: 'golden_skull',
    labelUk: 'Золотий череп',
    points: 60,
    isTrash: false,
    colorHex: '#FBBF24',
    size: 0.32,
  },
];

const TROVE_TRASH: ReadonlyArray<Omit<TreasureTroveItem, 'id'>> = [
  {
    kind: 'trash_can',
    labelUk: 'Іржава бляшанка',
    points: -25,
    isTrash: true,
    colorHex: '#78716C',
    size: 0.28,
  },
  {
    kind: 'trash_boot',
    labelUk: 'Старий чобіт',
    points: -25,
    isTrash: true,
    colorHex: '#57534E',
    size: 0.3,
  },
  {
    kind: 'trash_rock',
    labelUk: 'Камінь-сміття',
    points: -20,
    isTrash: true,
    colorHex: '#64748B',
    size: 0.28,
  },
];

export function pickTreasureTroveItem(
  rng: Rng,
  trashChance: number,
  index: number,
): TreasureTroveItem {
  const isTrash = rng.next() < trashChance;
  const spec = rng.pick(isTrash ? TROVE_TRASH : TROVE_TREASURES);
  return {
    id: `trove-${index}-${spec.kind}`,
    ...spec,
  };
}
