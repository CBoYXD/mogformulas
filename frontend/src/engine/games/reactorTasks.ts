import { createRng } from '../prng';
import type { ModeDifficulty } from '../../types/curriculum';

export interface ModuleTask {
  title: string;
  formulaId: string;
  formula: string;
  question: string;
  unit: string;
  answer: number;
  max: number;
  explanation: string;
}

export const MODULE_COUNT = 6;
export const HEAT = { easy: 28, medium: 40, hard: 50 };

export function reactorTask(
  seed: number,
  level: ModeDifficulty,
  module: number,
  attempt: number,
): ModuleTask {
  const rng = createRng(seed + attempt * 197 + module * 7111);
  const limit = { easy: 4, medium: 7, hard: 10 }[level];
  const i = rng.int(2, limit),
    r = rng.int(2, limit),
    u = i * r;
  const t = rng.int(2, limit);
  switch (module) {
    case 0:
      return {
        title: 'Пусковий струм',
        formulaId: 'p-dc-2',
        formula: 'I = U / R',
        question: 'Напруга ' + u + ' В, опір ' + r + ' Ом. Виставте силу струму.',
        answer: i,
        max: 12,
        unit: 'А',
        explanation:
          'За законом Ома поділіть напругу на опір. ' + u + ' / ' + r + ' = ' + i + ' А.',
      };
    case 1:
      return {
        title: 'Послідовне коло',
        formulaId: 'p-dc-14',
        formula: 'R = R₁ + R₂',
        question:
          'Два резистори на ' +
          i +
          ' Ом і ' +
          r +
          ' Ом з’єднано послідовно. Вкажіть загальний опір.',
        answer: i + r,
        max: 22,
        unit: 'Ом',
        explanation:
          'За послідовного з’єднання опори додаються. ' + i + ' + ' + r + ' = ' + (i + r) + ' Ом.',
      };
    case 2:
      return {
        title: 'Потужність помпи',
        formulaId: 'p-dc-5',
        formula: 'P = U · I',
        question:
          'На помпу подано ' + r + ' В, сила струму ' + i + ' А. Установіть споживану потужність.',
        answer: u,
        max: 100,
        unit: 'Вт',
        explanation: 'Помножте напругу на силу струму. ' + r + ' · ' + i + ' = ' + u + ' Вт.',
      };
    case 3:
      return {
        title: 'Заряд',
        formulaId: 'p-dc-1',
        formula: 'I = q / t',
        question:
          'Струм ' +
          i +
          ' А протікає ' +
          t +
          ' с. Знайдіть заряд, що проходить через поперечний переріз провідника.',
        answer: i * t,
        max: 100,
        unit: 'Кл',
        explanation: 'З рівняння I = q / t маємо q = It. ' + i + ' · ' + t + ' = ' + i * t + ' Кл.',
      };
    case 4:
      return {
        title: 'Розгалуження',
        formulaId: 'p-dc-4',
        formula: 'R = R₁ · R₂ / (R₁ + R₂)',
        question:
          'Два однакових резистори опором по ' +
          2 * r +
          ' Ом з’єднано паралельно. Знайдіть спільний опір.',
        answer: r,
        max: 24,
        unit: 'Ом',
        explanation:
          'Струм ділиться між двома однаковими гілками, тому еквівалентний опір удвічі менший. ' +
          2 * r +
          ' / 2 = ' +
          r +
          ' Ом.',
      };
    default:
      return {
        title: 'Запас енергії',
        formulaId: 'p-dc-6',
        formula: 'A = U · I · t',
        question:
          'Напруга ' + r + ' В, сила струму ' + i + ' А. Яку роботу виконає струм за ' + t + ' с?',
        answer: u * t,
        max: limit ** 3,
        unit: 'Дж',
        explanation:
          'Помножте потужність на час. ' + r + ' · ' + i + ' · ' + t + ' = ' + u * t + ' Дж.',
      };
  }
}

export function reactorTemp(now: number, correct: boolean, level: ModeDifficulty) {
  return correct ? Math.max(20, now - 10) : Math.min(100, now + HEAT[level]);
}
