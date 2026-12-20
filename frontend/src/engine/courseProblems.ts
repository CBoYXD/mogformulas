import { FORMULA_MAP } from '../data/formulas';
import type { ProblemTemplate } from './problemGenerator';
import type { Rng } from './prng';

interface Calculation {
  prompt: string;
  math: string;
  result: number;
  reason: string;
}

/** Additional practice for lessons outside the curated exam deck, plus calculus. */
function task(id: string, formulaId: string, generate: (rng: Rng) => Calculation): ProblemTemplate {
  const { subject, topicId, title, difficulty } = FORMULA_MAP[formulaId];
  return {
    id,
    topicId,
    subject,
    build(rng) {
      const { prompt, math, result, reason } = generate(rng);
      return {
        id,
        formulaId,
        subject,
        topicId,
        title,
        difficulty,
        questionText: prompt,
        promptLatex: math,
        explanation: reason,
        answer: String(result),
        numericAnswer: String(result),
      };
    },
  };
}
const L = String.raw;
export const courseProblems: ProblemTemplate[] = [
  task('percent-of', 'm-num-4', (rng) => {
    const p = 5 * rng.int(1, 18),
      n = 20 * rng.int(3, 30);
    return {
      prompt: 'Скільки становить указаний відсоток від числа?',
      math: p + '\\% \\text{ від }' + n + '=?',
      result: (n * p) / 100,
      reason:
        'Один відсоток — сота частина числа. Помножте ' + n + ' на ' + p + ' і поділіть на 100.',
    };
  }),
  task('percent-whole', 'm-num-5', (rng) => {
    const p = rng.pick([10, 15, 20, 25, 40, 50, 60, 75]),
      n = 20 * rng.int(2, 30),
      part = (n * p) / 100;
    return {
      prompt: 'Відома частина числа. Знайдіть ціле.',
      math: L`\frac{${p}}{100}x=${part},\quad x=?`,
      result: n,
      reason: 'Поділіть відому частину ' + part + ' на частку ' + p + '/100.',
    };
  }),
  task('linear-root', 'm-lin-3', (rng) => {
    const a = rng.int(2, 10),
      x = rng.int(1, 15),
      b = rng.int(1, 20),
      value = a * x + b;
    return {
      prompt: 'Розв’яжіть рівняння.',
      math: a + 'x+' + b + '=' + value + ',\\quad x=?',
      result: x,
      reason: 'Спочатку відніміть ' + b + ' від обох частин, потім поділіть на ' + a + '.',
    };
  }),
  task('system-eliminate', 'm-lin-7', (rng) => {
    const x = rng.int(4, 16),
      y = rng.int(1, 10);
    return {
      prompt: 'Додайте рівняння й знайдіть x.',
      math: L`\begin{cases}x+y=${x + y}\\x-y=${x - y}\end{cases}\quad x=?`,
      result: x,
      reason: 'У сумі +y та −y скоротяться. Залишиться 2x = ' + 2 * x + '.',
    };
  }),
  task('cancel-factor', 'm-rat-1', (rng) => {
    const a = rng.int(2, 9),
      x = a + rng.int(1, 12);
    return {
      prompt: 'Скоротіть дріб і знайдіть його значення.',
      math: L`x=${x},\quad\frac{x^2-${a * a}}{x-${a}}=?`,
      result: x + a,
      reason:
        'Розкладіть різницю квадратів. При x ≠ ' +
        a +
        ' можна скоротити x − ' +
        a +
        '. Залишиться x + ' +
        a +
        '.',
    };
  }),
  task('fraction-root', 'm-rat-2', (rng) => {
    const a = rng.int(2, 10),
      b = rng.int(1, 8),
      x = rng.int(2, 12);
    return {
      prompt: 'Знайдіть корінь рівняння.',
      math: L`\frac{${a}x-${a * x}}{x+${b}}=0,\quad x=?`,
      result: x,
      reason:
        'Прирівняйте чисельник до нуля. Значення −' +
        b +
        ' заборонене. Переконайтеся, що знайдений корінь допустимий.',
    };
  }),
  task('radical-boundary', 'm-fun-2', (rng) => {
    const a = rng.int(2, 9),
      b = rng.int(2, 13);
    return {
      prompt: 'З якого найменшого x існує дійсне значення функції?',
      math: L`y=\sqrt{${a}x-${a * b}},\quad x_{\min}=?`,
      result: b,
      reason: 'Підкореневий вираз має бути невід’ємним. Розв’яжіть ' + a + 'x ≥ ' + a * b + '.',
    };
  }),
  task('parabola-min', 'm-fun-6', (rng) => {
    const a = rng.int(2, 7),
      b = rng.int(1, 10),
      k = rng.int(-10, 20);
    return {
      prompt: 'Знайдіть найменше значення функції.',
      math: L`y=${a}(x-${b})^2${k >= 0 ? '+' : ''}${k},\quad y_{\min}=?`,
      result: k,
      reason: 'Квадрат невід’ємний. Він дорівнює нулю при x = ' + b + ', тож залишається стала.',
    };
  }),
  task('composition-value', 'm-fn10-5', (rng) => {
    const a = rng.int(2, 6),
      x = rng.int(1, 6),
      b = rng.int(1, 5);
    return {
      prompt: 'Знайдіть значення композиції.',
      math: L`f(x)=${a}x+${b},\quad g(x)=x^2,\quad f(g(${x}))=?`,
      result: a * x * x + b,
      reason:
        'Починайте з внутрішньої функції. Маємо g(' +
        x +
        ') = ' +
        x * x +
        '. Підставте це число у f.',
    };
  }),
  task('inverse-value', 'm-fn10-6', (rng) => {
    const a = rng.int(2, 7),
      x = rng.int(1, 14),
      b = rng.int(1, 13),
      y = a * x + b;
    return {
      prompt: 'Знайдіть значення оберненої функції.',
      math: L`f(x)=${a}x+${b},\quad f^{-1}(${y})=?`,
      result: x,
      reason:
        'Потрібне число, яке функція перетворює на ' + y + '. Зробіть дії у зворотному порядку.',
    };
  }),
  task('straight-angle', 'm-ang-1', (rng) => {
    const a = rng.int(10, 170);
    return {
      prompt: 'Кути α та β суміжні. Скільки градусів у куті β?',
      math: L`\alpha=${a}^\circ,\quad\beta=?^\circ`,
      result: 180 - a,
      reason: 'Разом кути утворюють розгорнутий кут. Від 180° відніміть ' + a + '°.',
    };
  }),
  task('exterior-angle', 'm-ang-5', (rng) => {
    const a = rng.int(15, 75),
      b = rng.int(20, 80);
    return {
      prompt: 'Знайдіть у градусах зовнішній кут при вершині C трикутника ABC.',
      math: L`A=${a}^\circ,\quad B=${b}^\circ,\quad C_{\text{зовн}}=?^\circ`,
      result: a + b,
      reason: 'Додайте величини двох внутрішніх кутів, не суміжних із шуканим.',
    };
  }),
  task('translate-x', 'm-tr-1', (rng) => {
    const x = rng.int(-7, 12),
      y = rng.int(-9, 10),
      a = rng.int(1, 8),
      b = rng.int(1, 10);
    return {
      prompt: 'Точку A переносять на вектор v. Знайдіть нову абсцису.',
      math: L`A(${x},${y}),\quad \vec v=(${a},-${b}),\quad x'=?`,
      result: x + a,
      reason:
        'До першої координати точки додайте першу координату вектора. Друга координата на x не впливає.',
    };
  }),
  task('rotate-x', 'm-tr-5', (rng) => {
    const x = rng.int(-9, 10),
      y = rng.int(-11, 12);
    return {
      prompt:
        'Точку повертають на 90° проти годинникової стрілки навколо початку координат. Знайдіть нову абсцису.',
      math: L`A(${x},${y}),\quad x'=?`,
      result: -y,
      reason: 'При повороті на чверть оберту (x, y) переходить у (−y, x).',
    };
  }),
  task('segment-projection', 'm-sp-8', (rng) => {
    const half = rng.int(2, 36);
    return {
      prompt:
        'Відрізок утворює кут 60° із площиною. Знайдіть довжину його ортогональної проєкції в сантиметрах.',
      math: L`l=${2 * half}\,\text{см},\quad l_{\text{пр}}=?\,\text{см}`,
      result: half,
      reason: 'Довжина проєкції дорівнює довжині відрізка, помноженій на cos 60° = 1/2.',
    };
  }),
  task('area-projection', 'm-sp-10', (rng) => {
    const half = rng.int(3, 70);
    return {
      prompt:
        'Площина многокутника утворює кут 60° з площиною проєкції. Знайдіть площу ортогональної проєкції у см².',
      math: L`S=${2 * half}\,\text{см}^2,\quad S_{\text{пр}}=?\,\text{см}^2`,
      result: half,
      reason: 'Площа проєкції дорівнює S · cos 60°. Косинус кута між площинами становить 1/2.',
    };
  }),
  task('derivative-product', 'm-der-13', (rng) => {
    const b = rng.int(1, 12),
      x = rng.int(1, 7);
    return {
      prompt: 'Використайте правило похідної добутку.',
      math: L`f(x)=x^2(x+${b}),\quad f'(${x})=?`,
      result: 2 * x * (x + b) + x * x,
      reason: 'Додайте два доданки. Маємо f′(x) = 2x(x + ' + b + ') + x². Підставте x = ' + x + '.',
    };
  }),
  task('derivative-quotient', 'm-der-14', (rng) => {
    const a = rng.int(2, 6),
      b = rng.int(2, 14);
    return {
      prompt: 'Знайдіть значення похідної частки при x = 0.',
      math: L`f(x)=\frac{${a}x+${b}}{x+1},\quad f'(0)=?`,
      result: a - b,
      reason:
        'Чисельник похідної дорівнює ' +
        a +
        '(x + 1) − (' +
        a +
        'x + ' +
        b +
        '). При x = 0 квадрат знаменника дорівнює 1.',
    };
  }),
  task('derivative-chain', 'm-der-15', (rng) => {
    const a = rng.int(2, 7),
      b = rng.int(1, 10),
      x = rng.int(0, 4);
    return {
      prompt: 'Знайдіть похідну складеної функції в точці.',
      math: L`f(x)=(${a}x+${b})^2,\quad f'(${x})=?`,
      result: 2 * a * (a * x + b),
      reason:
        'Помножте похідну квадрата на похідну його аргументу. Отримаєте 2·(' +
        a +
        'x + ' +
        b +
        ')·' +
        a +
        '.',
    };
  }),
  task('derivative-trig', 'm-der-24', (rng) => {
    const a = rng.int(2, 15),
      b = rng.int(0, 4),
      sign = b % 2 === 0 ? 1 : -1;
    const inner = a + 'x' + (b === 0 ? '' : '+' + (b === 1 ? '' : b) + '\\pi');
    return {
      prompt: 'Застосуйте ланцюгове правило і знайдіть значення в нулі.',
      math: L`f(x)=\sin(${inner}),\quad f'(0)=?`,
      result: a * sign,
      reason: 'Похідна аргументу дає множник ' + a + '. При x = 0 косинус дорівнює ' + sign + '.',
    };
  }),
];
