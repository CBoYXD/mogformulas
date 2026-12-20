import { createRng } from '../prng';

export type LootKind = 'coin' | 'gem' | 'crown' | 'bomb' | 'rock' | 'bolt';
export interface LootDrop {
  id: string;
  kind: LootKind;
  startMs: number;
  durationMs: number;
  lane: number;
}

/** All times in the rules are relative to the beginning of a catch round. */
export interface LootState {
  score: number;
  taken: string[];
  boostUntilMs: number;
}

export const CATCH_MS = 10_000;
export const BOOST_MS = 3_000;
export const LOOT_POINTS: Readonly<Record<LootKind, number>> = {
  coin: 10,
  gem: 50,
  crown: 150,
  bomb: -100,
  rock: -30,
  bolt: 0,
};

export function createDrops(seed: number): LootDrop[] {
  const rng = createRng(seed);
  // Two boosts and a crown per round. Keep the first throw safe and the crown within reach.
  const specials = new Map<number, LootKind>([
    [0, 'coin'],
    [rng.int(2, 4), 'bolt'],
    [rng.int(10, 12), 'bolt'],
    [rng.pick([6, 7, 8, 9, 13, 14, 15]), 'crown'],
  ]);
  const rest = rng.shuffle<LootKind>([
    'coin',
    'coin',
    'coin',
    'coin',
    'coin',
    'coin',
    'coin',
    'gem',
    'gem',
    'gem',
    'bomb',
    'bomb',
    'rock',
    'rock',
  ]);
  const freeAt = [0, 0, 0, 0];
  return Array.from({ length: specials.size + rest.length }, (_, index) => {
    const startMs = Math.max(0, index * 500 - 250);
    const durationMs = rng.int(1300, 1650);
    // Give a lane a short break after each item, so a late tap cannot hit its successor.
    const lane = rng.pick([0, 1, 2, 3].filter((n) => freeAt[n] <= startMs));
    freeAt[lane] = startMs + durationMs + 100;
    return {
      id: (seed >>> 0).toString(36) + '-' + index,
      kind: specials.get(index) ?? rest.pop()!,
      startMs,
      durationMs,
      lane,
    };
  });
}

export function lootActive(drop: LootDrop, elapsedMs: number): boolean {
  return (
    elapsedMs >= 0 &&
    elapsedMs < CATCH_MS &&
    elapsedMs >= drop.startMs &&
    elapsedMs < drop.startMs + drop.durationMs
  );
}

export function collectLoot(
  state: LootState,
  drops: LootDrop[],
  id: string,
  elapsedMs: number,
): LootState {
  const drop = drops.find((item) => item.id === id);
  if (!drop || state.taken.includes(id) || !lootActive(drop, elapsedMs)) return state;
  const points = LOOT_POINTS[drop.kind];
  const multiplier = points > 0 && elapsedMs < state.boostUntilMs ? 2 : 1;
  return {
    taken: [...state.taken, id],
    score: Math.max(0, state.score + points * multiplier),
    boostUntilMs: drop.kind === 'bolt' ? elapsedMs + BOOST_MS : state.boostUntilMs,
  };
}
