import { createRng } from '../../../engine/prng';

export type VaultLootKind = 'coin' | 'emerald' | 'chest' | 'crown' | 'multiplier' | 'bomb';

export interface VaultLootItem {
  id: string;
  kind: VaultLootKind;
  x: number; // -2.8 .. 2.8
  z: number; // -1.2 .. 1.6
  radius: number;
  weight: number; // 1.0 (fast) .. 2.4 (heavy)
  basePoints: number;
  isTrap: boolean;
  isMultiplier?: boolean;
  labelUk: string;
  colorHex: string;
  collected: boolean;
}

export function createTreasureVaultItems(seed: number, roundIndex: number): VaultLootItem[] {
  const rng = createRng(seed + roundIndex * 5381);
  const specs: Array<{
    kind: VaultLootKind;
    radius: number;
    weight: number;
    basePoints: number;
    isTrap: boolean;
    isMultiplier?: boolean;
    labelUk: string;
    colorHex: string;
  }> = [
    {
      kind: 'crown',
      radius: 0.28,
      weight: 2.2,
      basePoints: 220,
      isTrap: false,
      labelUk: 'Золота корона',
      colorHex: '#FBBF24',
    },
    {
      kind: 'chest',
      radius: 0.3,
      weight: 2.4,
      basePoints: 180,
      isTrap: false,
      labelUk: 'Скриня злиток',
      colorHex: '#F59E0B',
    },
    {
      kind: 'emerald',
      radius: 0.21,
      weight: 1.3,
      basePoints: 110,
      isTrap: false,
      labelUk: 'Смарагд',
      colorHex: '#10B981',
    },
    {
      kind: 'emerald',
      radius: 0.21,
      weight: 1.3,
      basePoints: 110,
      isTrap: false,
      labelUk: 'Смарагд',
      colorHex: '#10B981',
    },
    {
      kind: 'coin',
      radius: 0.19,
      weight: 1.0,
      basePoints: 70,
      isTrap: false,
      labelUk: 'Золотий злиток',
      colorHex: '#FACC15',
    },
    {
      kind: 'coin',
      radius: 0.19,
      weight: 1.0,
      basePoints: 70,
      isTrap: false,
      labelUk: 'Золотий злиток',
      colorHex: '#FACC15',
    },
    {
      kind: 'multiplier',
      radius: 0.2,
      weight: 1.1,
      basePoints: 40,
      isTrap: false,
      isMultiplier: true,
      labelUk: 'Призма ×2',
      colorHex: '#D946EF',
    },
    {
      kind: 'bomb',
      radius: 0.24,
      weight: 1.5,
      basePoints: -100,
      isTrap: true,
      labelUk: 'Вибухова бочка',
      colorHex: '#EF4444',
    },
    {
      kind: 'bomb',
      radius: 0.24,
      weight: 1.5,
      basePoints: -100,
      isTrap: true,
      labelUk: 'Вибухова бочка',
      colorHex: '#EF4444',
    },
  ];

  // Spread across clean non-overlapping slots in the 3D chamber
  const slots: Array<[number, number]> = rng.shuffle([
    [-2.2, 0.3],
    [-1.4, 1.15],
    [-0.65, 0.45],
    [0.05, 1.28],
    [0.72, 0.4],
    [1.48, 1.18],
    [2.18, 0.35],
    [-1.1, -0.35],
    [1.15, -0.32],
  ]);

  return specs.map((spec, idx) => ({
    id: `vault-${roundIndex}-${idx}`,
    ...spec,
    x: slots[idx][0] + (rng.next() - 0.5) * 0.18,
    z: slots[idx][1] + (rng.next() - 0.5) * 0.14,
    collected: false,
  }));
}
