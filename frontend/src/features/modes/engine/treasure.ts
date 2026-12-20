import { createRng } from '../../../engine/prng';

export type TreasureKind = 'coin' | 'emerald' | 'chest' | 'crown' | 'bomb' | 'boot';

export interface TreasureDrop {
  id: string;
  kind: TreasureKind;
  lane: number; // 0..4
  yPct: number; // 0..100
  speedPctPerSec: number;
  spawnAtMs: number;
  basePoints: number;
  isTrap: boolean;
  labelUk: string;
  caught: boolean;
  missed: boolean;
}

export const TREASURE_META: Record<
  TreasureKind,
  { labelUk: string; basePoints: number; isTrap: boolean; colorHex: string }
> = {
  coin: { labelUk: 'Золота монета', basePoints: 40, isTrap: false, colorHex: '#FACC15' },
  emerald: { labelUk: 'Смарагд', basePoints: 80, isTrap: false, colorHex: '#10B981' },
  chest: { labelUk: 'Скриня скарбів', basePoints: 140, isTrap: false, colorHex: '#F59E0B' },
  crown: { labelUk: 'Золота корона', basePoints: 200, isTrap: false, colorHex: '#FBBF24' },
  bomb: { labelUk: 'Пастка-бомба', basePoints: -90, isTrap: true, colorHex: '#EF4444' },
  boot: { labelUk: 'Старий черевик', basePoints: -35, isTrap: true, colorHex: '#78716C' },
};

export function createTreasureWave(seed: number, roundIndex: number, count = 11): TreasureDrop[] {
  const rng = createRng(seed + roundIndex * 4999);
  const safeTreasures: TreasureKind[] = ['coin', 'emerald', 'chest', 'crown'];
  const lootTable: TreasureKind[] = [
    'coin',
    'coin',
    'coin',
    'emerald',
    'emerald',
    'chest',
    'crown',
    'bomb',
    'boot',
  ];

  const openingLanes = rng.shuffle([0, 1, 2, 3, 4]);
  const drops: TreasureDrop[] = [];
  for (let i = 0; i < count; i++) {
    const kind =
      i < 3
        ? safeTreasures[i % safeTreasures.length]
        : i === count - 2
          ? 'chest'
          : rng.pick(lootTable);
    const meta = TREASURE_META[kind];
    drops.push({
      id: `tr-${roundIndex}-${i}`,
      kind,
      lane: i < 3 ? openingLanes[i] : rng.int(0, 4),
      yPct: i === 0 ? 18 : i === 1 ? 8 : i === 2 ? -2 : -12,
      speedPctPerSec: 26 + rng.next() * 18,
      spawnAtMs: i < 3 ? 0 : (i - 2) * 380,
      basePoints: meta.basePoints,
      isTrap: meta.isTrap,
      labelUk: meta.labelUk,
      caught: false,
      missed: false,
    });
  }
  return drops;
}

export function scoreTreasureCatch(
  item: Pick<TreasureDrop, 'basePoints' | 'isTrap' | 'labelUk'>,
  currentCombo: number,
): { deltaPoints: number; nextCombo: number; isTrap: boolean; text: string } {
  if (item.isTrap) {
    return {
      deltaPoints: item.basePoints,
      nextCombo: 0,
      isTrap: true,
      text: `${item.labelUk}! ${item.basePoints}`,
    };
  }
  const nextCombo = currentCombo + 1;
  const mult = nextCombo >= 5 ? 1.5 : nextCombo >= 3 ? 1.25 : 1.0;
  const deltaPoints = Math.round(item.basePoints * mult);
  return {
    deltaPoints,
    nextCombo,
    isTrap: false,
    text: `+${deltaPoints} (${item.labelUk})`,
  };
}
