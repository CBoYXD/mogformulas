import { createRng } from '../prng';

export const LABS = {
  range: 'Політ',
  pendulum: 'Маятник',
  optics: 'Заломлення',
  cylinder: 'Циліндр',
  double: 'Подвійний кут',
  half: 'Половинний кут',
};
export type Experiment = keyof typeof LABS;
export const gravity = 9.8;
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const degrees = (angle: number) => (angle * 180) / Math.PI;
const instruments = [0, 1, 2, 3].map(
  (maximumFractionDigits) => new Intl.NumberFormat('uk-UA', { maximumFractionDigits }),
);
export const format = (x: number, digits = 2) =>
  instruments[digits].format(Number(x.toFixed(digits)) || 0);

export function flight(speed: number, angle: number) {
  const vx = speed * Math.cos(rad(angle));
  const vy = speed * Math.sin(rad(angle));
  const duration = (2 * vy) / gravity;
  return {
    duration,
    range: vx * duration,
    height: (vy * vy) / (2 * gravity),
    point: (t: number) => [vx * t, vy * t - (gravity * t * t) / 2],
  };
}

export function period(lengthCm: number) {
  return 2 * Math.PI * Math.sqrt(lengthCm / 100 / gravity);
}

export function refraction(index: number, angle: number) {
  return degrees(Math.asin(Math.sin(rad(angle)) / index));
}

interface LabSpec {
  formulaId: string;
  formula: string;
  unit: string;
  control: string;
  limits: [number, number];
  target: number;
  targetUnit: string;
  digits: number;
  prompt: string;
  result: string;
  hint: string;
  action: string;
  reading: (value: number) => number;
  parameter: number;
}

export function experiment(which: Experiment, seed: number, index: number): LabSpec {
  const rng = createRng(seed + index * 139);
  const targetAngle = rng.pick([15, 20, 25, 30, 35, 40, 45]);
  const v = rng.pick([10, 14, 18, 22, 26]);
  const n = rng.pick([1.33, 1.5]);
  const radius = rng.int(2, 8);
  switch (which) {
    case 'range':
      return {
        formulaId: 'p-kin-9',
        formula: 'L=\\frac{v_0^2\\sin(2\\alpha)}{g}',
        control: 'Кут запуску',
        limits: [5, 85],
        unit: '°',
        target: targetAngle,
        targetUnit: 'м',
        digits: 2,
        parameter: v,
        prompt:
          'Кулька летить зі швидкістю ' +
          v +
          ' м/с і падає на висоті старту. Знехтуйте опором повітря. Візьміть g = 9,8 м/с².',
        result: 'Дальність',
        action: 'Запустити',
        hint: 'Знайдіть sin(2α) = Lg / v₀². Кути α та 90° − α дають однакову дальність. Максимум досягається за 45°.',
        reading: (angle) => flight(v, angle).range,
      };
    case 'pendulum':
      return {
        formulaId: 'p-osc-2',
        formula: 'T=2\\pi\\sqrt{\\frac{l}{g}}',
        control: 'Довжина нитки',
        limits: [10, 200],
        unit: 'см',
        target: rng.int(4, 38) * 5,
        targetUnit: 'с',
        digits: 3,
        parameter: 0,
        prompt:
          'Підберіть довжину математичного маятника для потрібного періоду малих коливань. Візьміть g = 9,8 м/с².',
        result: 'Період',
        action: 'Виміряти період',
        hint: 'Піднесіть T / (2π) до квадрата та помножте на g. Довжину в метрах переведіть у сантиметри.',
        reading: period,
      };
    case 'optics':
      return {
        formulaId: 'p-opt-1',
        formula: 'n_1\\sin\\alpha=n_2\\sin\\gamma',
        control: 'Кут падіння',
        limits: [0, 75],
        unit: '°',
        target: rng.int(2, 14) * 5,
        targetUnit: '°',
        digits: 2,
        parameter: n,
        prompt:
          'Промінь іде з повітря (n₁ = 1) у ' +
          (n === 1.33 ? 'воду' : 'скло') +
          ' (n₂ = ' +
          format(n) +
          '). Кути відлічуйте від нормалі.',
        result: 'Кут заломлення',
        action: 'Увімкнути лазер',
        hint: 'Знайдіть sin α = n₂ · sin γ / n₁. У густішому оптичному середовищі промінь наближається до нормалі.',
        reading: (value) => refraction(n, value),
      };
    case 'cylinder':
      return {
        formulaId: 'm-str-1',
        formula: 'V=\\pi R^2h',
        control: 'Висота рідини',
        limits: [1, 20],
        unit: 'см',
        target: rng.int(3, 19),
        targetUnit: 'см³',
        digits: 1,
        parameter: radius,
        prompt:
          'Радіус основи посудини — ' +
          radius +
          ' см. Підберіть висоту стовпа рідини для потрібного об’єму.',
        result: 'Об’єм',
        action: 'Наповнити',
        hint: 'Площа основи дорівнює πR². Поділіть потрібний об’єм на площу основи, щоб знайти висоту.',
        reading: (h) => Math.PI * radius ** 2 * h,
      };
    case 'double':
      return {
        formulaId: 'm-trig-a8',
        formula: '\\cos 2\\alpha=\\cos^2\\alpha-\\sin^2\\alpha',
        control: 'Кут α',
        limits: [0, 180],
        unit: '°',
        target: rng.pick([15, 30, 45, 60, 75, 90]),
        targetUnit: '',
        digits: 3,
        parameter: 0,
        prompt:
          'Установіть кут α так, щоб горизонтальна координата точки на одиничному колі для кута 2α збіглася з ціллю.',
        result: 'Косинус подвійного кута',
        action: 'Перевірити проєкцію',
        hint: 'Косинус — це координата x. Знайдіть на колі кут 2α з потрібною координатою, а потім поділіть його навпіл.',
        reading: (angle) => Math.cos(rad(2 * angle)),
      };
    case 'half':
      return {
        formulaId: 'm-trig-a28',
        formula: '\\cos^2\\frac{\\alpha}{2}=\\frac{1+\\cos\\alpha}{2}',
        control: 'Кут α',
        limits: [0, 360],
        unit: '°',
        target: rng.int(1, 11) * 30,
        targetUnit: '',
        digits: 3,
        parameter: 0,
        prompt:
          'Виберіть кут α від 0° до 360°. Точка для кута α/2 має потрапити на жовту лінію. Ціль — косинус без квадрата.',
        result: 'Косинус половинного кута',
        action: 'Поділити кут навпіл',
        hint: 'Згадайте α = 0°. Косинус дорівнює 1, тому в чисельнику стоїть плюс. Після добування кореня визначте знак за точкою для α/2. Праворуч косинус додатний, ліворуч від’ємний, на вертикальній осі нуль.',
        reading: (angle) => Math.cos(rad(angle / 2)),
      };
  }
}

export function readingText(task: LabSpec, value: number) {
  return (
    format(task.reading(value), task.digits) +
    (task.targetUnit === '°' ? '°' : task.targetUnit ? ' ' + task.targetUnit : '')
  );
}

export function isTarget(task: LabSpec, value: number) {
  // The instrument displays a rounded reading. Accept all equivalent settings,
  // including 45° and 135° whose double-angle cosines round to ±0.
  return (
    Number.isInteger(value) &&
    value >= task.limits[0] &&
    value <= task.limits[1] &&
    Number(task.reading(value).toFixed(task.digits)) ===
      Number(task.reading(task.target).toFixed(task.digits))
  );
}
