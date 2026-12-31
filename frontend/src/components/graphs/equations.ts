import { curve } from './curve';

const square = (x: number) => x * x;

function squareAt(level: number) {
  const root = Math.sqrt(Math.abs(level));
  return curve(
    'y = x²  і  y = ' + String(level).replace('-', '−'),
    square,
    level < 0
      ? 'Горизонталь проходить нижче осі x. Парабола до неї не дістає, отже, у дійсних числах коренів немає.'
      : 'Горизонталь перетинає параболу двічі. В обох точках однакова висота, а координати x протилежні.',
    {
      min: -6,
      max: 6,
      initial: level < 0 ? 0 : root,
      top: Math.abs(level) + 5,
      bottom: Math.min(-2, level - 2),
      showBoth: true,
      companion: curve('y = ' + String(level).replace('-', '−'), () => level, ''),
    },
  );
}

export const equations = {
  zeroPower: curve(
    'y = x⁰',
    () => 1,
    'На обох півосях висота та сама, 1. У шкільному правилі для нульового степеня основа має бути ненульовою. Точку (0, 1) виколюємо.',
    { holes: [[0, 1]] },
  ),
  singleRoot: curve(
    'y = (x − 1)²',
    (x) => square(x - 1),
    'При x = 1 квадрат дорівнює нулю. По обидва боки він додатний. Парабола лише торкається осі x, тож D = 0.',
  ),
  noRoots: curve(
    'y = x² + 1',
    (x) => square(x) + 1,
    'Найнижча точка (0, 1) вже над віссю x. На графіку немає перетинів з нею. Підставте коефіцієнти у формулу D = 0² − 4 · 1 · 1 = −4.',
    { initial: 0 },
  ),
  positiveSquare: squareAt(16),
  negativeSquare: squareAt(-9),
  square25: squareAt(25),
  impossibleRoot: curve(
    'y = √x  і  y = −2',
    Math.sqrt,
    'Після піднесення до квадрата вийшло x = 4. Перевірте висоту при x = 4. На кривій маємо 2, на прямій −2. Спільної точки немає.',
    {
      initial: 4,
      min: -1,
      max: 7,
      top: 3,
      showBoth: true,
      companion: curve('y = −2', () => -2, ''),
    },
  ),
  solveLine: curve(
    'y = 3x − 12',
    (x) => 3 * x - 12,
    'Щоб розв’язати 3x − 12 = 0, знайдіть точку на осі x. Її абсциса x = 4.',
    { initial: 4, min: 0, max: 7, top: 10, bottom: -13 },
  ),
  sameLine: curve(
    'y = 3 − x',
    (x) => 3 - x,
    'Із 2x + 2y = 6 отримуємо y = (6 − 2x)/2. Пунктир накриває першу пряму, тож кожна її точка підходить обом рівнянням.',
    { showBoth: true, companion: curve('y = (6 − 2x)/2', (x) => (6 - 2 * x) / 2, '') },
  ),
  parallelLines: curve(
    'y = 2x + 1  і  y = 2x − 3',
    (x) => 2 * x + 1,
    'Змістіть точку вправо на 1. Обидві висоти зростуть на 2, різниця лишиться 4. Паралельні прямі не перетинаються.',
    { showBoth: true, companion: curve('y = 2x − 3', (x) => 2 * x - 3, '') },
  ),
  perpendicular: curve(
    'y = 2x  і  y = −x/2',
    (x) => 2 * x,
    'Перша пряма за крок вправо піднімається на дві клітинки. Друга за два кроки вправо опускається на одну. Добуток нахилів 2 · (−½) = −1.',
    // Equal physical length per unit on both axes (346 × 200 drawing area).
    {
      min: -8.65,
      max: 8.65,
      top: 5,
      showBoth: true,
      companion: curve('y = −x/2', (x) => -x / 2, ''),
    },
  ),
  axes: curve(
    'y = 2  і  x = 3',
    () => 2,
    'Синя пряма горизонтальна. На жовтій вертикалі x завжди дорівнює 3, а y може бути будь-яким. Одному x відповідає багато y, тому вертикаль не задає функцію y від x.',
    { initial: 3, vertical: 3 },
  ),
  lineCircle: curve(
    'y = x² + (x + 1)²',
    (x) => square(x) + square(x + 1),
    'У коло x² + y² = 5 підставили y = x + 1. Порівняйте ліву частину з 5. Рівність виконується при x = −2 і x = 1. На прямій це точки (−2, −1) і (1, 2).',
    { min: -3, max: 2, top: 9, bottom: -1, showBoth: true, companion: curve('y = 5', () => 5, '') },
  ),
  inverseExp: curve(
    'y = 2ˣ  і  y = log₂ x',
    (x) => 2 ** x,
    'Степінь переводить 3 у 8. Логарифм повертає 8 у 3. Звірте пари (3, 8) і (8, 3) на двох кривих.',
    {
      initial: 3,
      min: -2,
      max: 9,
      top: 9,
      bottom: -2,
      showBoth: true,
      companion: curve('y = log₂ x', Math.log2, '', { poles: [0] }),
    },
  ),
};
