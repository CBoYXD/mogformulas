import { createRng } from '../../../engine/prng';

export interface AlchemistReactorTarget {
  zoneMin: number; // e.g. 42
  zoneMax: number; // e.g. 68
  initialPressure: number;
  elixirName: string;
}

const ELIXIR_NAMES = [
  'Еліксир Точності',
  'Кристал Рівноваги',
  'Есенція Ньютона',
  'Філософський Вектор',
  'Конденсат Кванта',
];

export function generateAlchemistReactor(roundIndex: number, seed: number): AlchemistReactorTarget {
  const rng = createRng(seed + roundIndex * 6133);
  const center = rng.int(44, 62);
  return {
    zoneMin: center - 13,
    zoneMax: center + 13,
    initialPressure: rng.next() > 0.5 ? 20 : 82,
    elixirName: ELIXIR_NAMES[roundIndex % ELIXIR_NAMES.length],
  };
}

export function evaluateReactorStabilize(
  pressure: number,
  target: AlchemistReactorTarget,
): { success: boolean; bonusPoints: number; message: string } {
  if (pressure >= target.zoneMin && pressure <= target.zoneMax) {
    return {
      success: true,
      bonusPoints: 165,
      message: `${target.elixirName} кристалізовано в ідеальному тиску! (+165 очок)`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    message: 'Тиск вийшов за межі золотої зони — пара розсіялася.',
  };
}

export interface AlchemistReagent {
  id: string;
  name: string;
  colorHex: string;
  deltaTemp: number;
  deltaPressure: number;
}

export interface AlchemistSynthesisPuzzle {
  elixirName: string;
  startTemp: number;
  startPressure: number;
  targetTempMin: number;
  targetTempMax: number;
  targetPressureMin: number;
  targetPressureMax: number;
  reagents: [AlchemistReagent, AlchemistReagent, AlchemistReagent];
  maxPours: number;
}

const REAGENT_SETS: Array<[AlchemistReagent, AlchemistReagent, AlchemistReagent]> = [
  [
    { id: 'r1', name: 'Вогняна сіль', colorHex: '#F97316', deltaTemp: 22, deltaPressure: 10 },
    { id: 'r2', name: 'Лід-ефір', colorHex: '#38BDF8', deltaTemp: -16, deltaPressure: 18 },
    { id: 'r3', name: 'Вакуум-крапля', colorHex: '#A855F7', deltaTemp: 6, deltaPressure: -22 },
  ],
  [
    { id: 'r1', name: 'Плазма ртуті', colorHex: '#EF4444', deltaTemp: 24, deltaPressure: -12 },
    { id: 'r2', name: 'Кріо-кварц', colorHex: '#22D3EE', deltaTemp: -18, deltaPressure: -10 },
    { id: 'r3', name: 'Екстракт тиску', colorHex: '#EAB308', deltaTemp: -4, deltaPressure: 24 },
  ],
];

export function generateAlchemistPuzzle(
  roundIndex: number,
  seed: number,
): AlchemistSynthesisPuzzle {
  const rng = createRng(seed + roundIndex * 6133);
  const reagents = REAGENT_SETS[roundIndex % REAGENT_SETS.length];
  const startTemp = rng.int(34, 52);
  const startPressure = rng.int(34, 52);

  // Pick a guaranteed 2-pour combination that keeps target comfortably inside [16..84]
  let solvedTemp = startTemp;
  let solvedPressure = startPressure;
  for (let attempt = 0; attempt < 12; attempt++) {
    const first = reagents[rng.int(0, 2)];
    const second = reagents[rng.int(0, 2)];
    const t = startTemp + first.deltaTemp + second.deltaTemp;
    const p = startPressure + first.deltaPressure + second.deltaPressure;
    if (t >= 20 && t <= 80 && p >= 20 && p <= 80) {
      solvedTemp = t;
      solvedPressure = p;
      break;
    }
  }

  return {
    elixirName: ELIXIR_NAMES[roundIndex % ELIXIR_NAMES.length],
    startTemp,
    startPressure,
    targetTempMin: Math.max(8, solvedTemp - 11),
    targetTempMax: Math.min(92, solvedTemp + 11),
    targetPressureMin: Math.max(8, solvedPressure - 11),
    targetPressureMax: Math.min(92, solvedPressure + 11),
    reagents,
    maxPours: 4,
  };
}

export function evaluateAlchemistSynthesis(
  temp: number,
  pressure: number,
  puzzle: AlchemistSynthesisPuzzle,
): { success: boolean; bonusPoints: number; message: string } {
  const tempOk = temp >= puzzle.targetTempMin && temp <= puzzle.targetTempMax;
  const pressOk = pressure >= puzzle.targetPressureMin && pressure <= puzzle.targetPressureMax;
  if (tempOk && pressOk) {
    return {
      success: true,
      bonusPoints: 185,
      message: `${puzzle.elixirName} синтезовано ідеально (${temp}° / ${pressure} атм)!`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    message: `Реакція нестабільна (${temp}° / ${pressure} атм) — суміш не потрапила в золоту зону.`,
  };
}
