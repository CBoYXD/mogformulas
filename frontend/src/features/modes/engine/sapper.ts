import { createRng } from '../../../engine/prng';

export type WireColor = 'red' | 'blue' | 'yellow' | 'emerald' | 'white';

export interface WireSpec {
  id: number;
  color: WireColor;
  labelUk: string;
  hex: string;
  cut: boolean;
}

export interface BombHardwareState {
  serialNumber: string; // e.g. "UA-482B"
  lastDigit: number;
  lastDigitEven: boolean;
  batteries: number; // 1..3
  indicator: 'FRK' | 'CAR' | 'SIG';
  strikes: number;
  maxStrikes: number;
  modulesDefused: number;
  totalModules: number;
  bombTimerSec: number;
}

export interface SapperWireChallenge {
  kind: 'wires';
  wires: WireSpec[];
  ruleText: string;
  correctWireIndex: number;
}

export interface SapperSwitchChallenge {
  kind: 'switches';
  targetBits: [boolean, boolean, boolean, boolean];
  targetVoltage: number;
  weights: [8, 4, 2, 1];
  labels: [string, string, string, string];
  hintText: string;
}

export const SAPPER_MANUAL_RULES: string[] = [
  '1. Якщо є 2+ червоні дроти і остання цифра серійника НЕПАРНА → ріжте ОСТАННІЙ червоний.',
  '2. Інакше, якщо рівно ОДИН синій дріт → ріжте саме ЦЕЙ синій.',
  '3. Інакше, якщо є жовтий дріт і остання цифра серійника ПАРНА → ріжте ПЕРШИЙ жовтий.',
  '4. Інакше, якщо червоних дротів НЕМАЄ → ріжте ДРУГИЙ дріт зверху (#2). В інших випадках → ОСТАННІЙ.',
];

export type SapperModuleChallenge = SapperWireChallenge | SapperSwitchChallenge;

const WIRE_PALETTE: Record<WireColor, { labelUk: string; hex: string }> = {
  red: { labelUk: 'Червоний', hex: '#EF4444' },
  blue: { labelUk: 'Синій', hex: '#3B82F6' },
  yellow: { labelUk: 'Жовтий', hex: '#FACC15' },
  emerald: { labelUk: 'Зелений', hex: '#10B981' },
  white: { labelUk: 'Білий', hex: '#E4E4E7' },
};

export function createBombHardware(seed: number, totalModules = 5): BombHardwareState {
  const rng = createRng(seed ^ 0x5a99e7);
  const d1 = rng.int(1, 9);
  const d2 = rng.int(0, 9);
  const d3 = rng.int(0, 9);
  const letter = rng.pick(['A', 'B', 'K', 'M', 'X', 'Z']);
  const indicators: Array<'FRK' | 'CAR' | 'SIG'> = ['FRK', 'CAR', 'SIG'];
  return {
    serialNumber: `UA-${d1}${d2}${d3}${letter}`,
    lastDigit: d3,
    lastDigitEven: d3 % 2 === 0,
    batteries: rng.int(1, 3),
    indicator: rng.pick(indicators),
    strikes: 0,
    maxStrikes: 3,
    modulesDefused: 0,
    totalModules,
    bombTimerSec: 120,
  };
}

/**
 * Authentic deterministic bomb-defusal wire rule (inspired by Keep Talking and Nobody Explodes).
 */
export function resolveCorrectWireIndex(
  wires: WireSpec[],
  bomb: BombHardwareState,
): {
  index: number;
  ruleText: string;
} {
  const redIndices = wires.map((w, i) => (w.color === 'red' ? i : -1)).filter((i) => i >= 0);
  const blueIndices = wires.map((w, i) => (w.color === 'blue' ? i : -1)).filter((i) => i >= 0);
  const yellowIndices = wires.map((w, i) => (w.color === 'yellow' ? i : -1)).filter((i) => i >= 0);

  if (redIndices.length >= 2 && !bomb.lastDigitEven) {
    return {
      index: redIndices[redIndices.length - 1],
      ruleText:
        'Інструкція сапера: якщо є 2+ червоні дроти і остання цифра серійника непарна — переріж ОСТАННІЙ червоний дріт.',
    };
  }
  if (blueIndices.length === 1) {
    return {
      index: blueIndices[0],
      ruleText:
        'Інструкція сапера: якщо на панелі рівно ОДИН синій дріт — негайно переріж саме його.',
    };
  }
  if (yellowIndices.length >= 1 && bomb.lastDigitEven) {
    return {
      index: yellowIndices[0],
      ruleText:
        'Інструкція сапера: остання цифра серійника парна і є жовтий дріт — переріж ПЕРШИЙ жовтий дріт.',
    };
  }
  if (redIndices.length === 0) {
    return {
      index: 1,
      ruleText:
        'Інструкція сапера: якщо червоних дротів немає взагалі — переріж ДРУГИЙ дріт зверху.',
    };
  }
  return {
    index: wires.length - 1,
    ruleText:
      'Інструкція сапера: в усіх інших випадках безпечно перерізати ОСТАННІЙ (нижній) дріт.',
  };
}

export function generateSapperChallenge(
  bomb: BombHardwareState,
  roundIndex: number,
  seed: number,
): SapperModuleChallenge {
  const rng = createRng(seed + roundIndex * 7919);
  if (roundIndex % 2 === 1) {
    const targetVoltage = rng.int(3, 14);
    const bits: [boolean, boolean, boolean, boolean] = [
      Boolean(targetVoltage & 8),
      Boolean(targetVoltage & 4),
      Boolean(targetVoltage & 2),
      Boolean(targetVoltage & 1),
    ];
    return {
      kind: 'switches',
      targetBits: bits,
      targetVoltage,
      weights: [8, 4, 2, 1],
      labels: ['+8V', '+4V', '+2V', '+1V'],
      hintText: `Зберіть напругу ${targetVoltage}V на шині, перемикаючи 3D-тумблери (+8V, +4V, +2V, +1V).`,
    };
  }

  const colors: WireColor[] = ['red', 'blue', 'yellow', 'emerald', 'white'];
  const count = rng.int(4, 5);
  const wires: WireSpec[] = Array.from({ length: count }, (_, idx) => {
    const c = rng.pick(colors);
    return {
      id: idx,
      color: c,
      labelUk: WIRE_PALETTE[c].labelUk,
      hex: WIRE_PALETTE[c].hex,
      cut: false,
    };
  });

  const { index, ruleText } = resolveCorrectWireIndex(wires, bomb);
  return {
    kind: 'wires',
    wires,
    ruleText,
    correctWireIndex: index,
  };
}

export function evaluateSapperWireCut(
  challenge: SapperWireChallenge,
  wireIndex: number,
): {
  success: boolean;
  bonusPoints: number;
  timeDeltaSec: number;
  strikeAdded: boolean;
  message: string;
} {
  if (wireIndex === challenge.correctWireIndex) {
    return {
      success: true,
      bonusPoints: 160,
      timeDeltaSec: +8,
      strikeAdded: false,
      message: 'Дріт перерізано чисто! Модуль знешкоджено (+160 очок, +8 с до таймера).',
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    timeDeltaSec: -10,
    strikeAdded: true,
    message: 'ІСКРА! Не той дріт — зафіксовано помилку (−10 с на таймері бомби)!',
  };
}

export function evaluateSapperSwitches(
  challenge: SapperSwitchChallenge,
  playerBits: [boolean, boolean, boolean, boolean],
): {
  success: boolean;
  bonusPoints: number;
  timeDeltaSec: number;
  strikeAdded: boolean;
  message: string;
} {
  const matched = challenge.targetBits.every((b, idx) => b === playerBits[idx]);
  if (matched) {
    return {
      success: true,
      bonusPoints: 175,
      timeDeltaSec: +10,
      strikeAdded: false,
      message: 'Контур розімкнуто! Банк тумблерів знешкоджено (+175 очок, +10 с).',
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    timeDeltaSec: -8,
    strikeAdded: true,
    message: 'Хибна комбінація тумблерів! Перевірте код 1/0 (−8 с).',
  };
}
