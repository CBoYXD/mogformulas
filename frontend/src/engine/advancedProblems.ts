import type { ProblemSpec, ProblemTemplate } from './problemGenerator';
import type { Rng } from './prng';
import { CORE_FORMULA_MAP } from '../data/curatedCatalog';

type Example = Pick<
  ProblemSpec,
  | 'questionText'
  | 'promptLatex'
  | 'answer'
  | 'distractors'
  | 'explanation'
  | 'numericAnswer'
  | 'isLatex'
>;

function exercise(id: string, formulaId: string, generate: (rng: Rng) => Example): ProblemTemplate {
  const { topicId, title, difficulty } = CORE_FORMULA_MAP[formulaId];
  return {
    id,
    topicId,
    subject: 'math',
    build: (rng) => ({
      id,
      formulaId,
      topicId,
      title,
      subject: 'math',
      difficulty,
      isLatex: true,
      ...generate(rng),
    }),
  };
}
const fraction = (n: number, d: number) =>
  (n < 0 ? '-' : '') + '\\frac{' + Math.abs(n) + '}{' + d + '}';
export const advancedProblems: ProblemTemplate[] = [
  ...(['sin', 'cos'] as const).map((fn) =>
    exercise('trig-half-square-' + fn, fn === 'cos' ? 'm-trig-a28' : 'm-trig-a27', (rng) => {
      const d = rng.int(4, 10);
      const n = rng.int(1, d - 1) * rng.pick([-1, 1]);
      const v = fn === 'cos' ? n : -n;
      return {
        questionText: 'Знайдіть квадрат функції половинного кута.',
        promptLatex:
          '\\cos\\alpha=' + fraction(n, d) + ',\\quad \\' + fn + '^2\\frac{\\alpha}{2}=?',
        answer: fraction(d + v, 2 * d),
        distractors: [
          fraction(d - v, 2 * d),
          d + 3 * v === 0 ? fraction(v - d, 2 * d) : fraction(d + v, d),
          fraction(-d - v, 2 * d),
        ],
        explanation:
          'Для квадрата ' +
          (fn === 'cos' ? 'косинуса беремо 1 + cos α' : 'синуса беремо 1 − cos α') +
          '. Ділимо на 2. Отримуємо ' +
          (d + v) +
          '/' +
          2 * d +
          '.',
      };
    }),
  ),
  exercise('trig-half-sign', 'm-ext-4', (rng) => {
    const alpha = rng.pick([60, 90, 120, 240, 270, 300, 420, 450, 480, 600, 630, 660]);
    const half = alpha / 2;
    const cos = rng.pick([true, false]);
    const degrees = cos ? (half + 90) % 360 : half;
    const negative = degrees > 180;
    const base = degrees % 180;
    const magnitude =
      base === 30 || base === 150 ? '1' : base === 45 || base === 135 ? '\\sqrt{2}' : '\\sqrt{3}';
    const other = magnitude === '1' ? '\\sqrt{3}' : '1';
    const letter = cos ? 'cos' : 'sin';
    const v = '\\frac{' + magnitude + '}{2}',
      w = '\\frac{' + other + '}{2}';
    return {
      questionText: 'Визначте значення з урахуванням чверті половинного кута.',
      promptLatex: '\\alpha=' + alpha + '^\\circ,\\quad \\' + letter + '\\frac{\\alpha}{2}=?',
      answer: (negative ? '-' : '') + v,
      distractors: [(negative ? '' : '-') + v, w, '-' + w],
      explanation:
        'Кут α/2 = ' +
        half +
        '°. Це ' +
        (Math.floor(half / 90) + 1) +
        '-а чверть. Значення ' +
        letter +
        ' тут ' +
        (negative ? 'від’ємне.' : 'додатне.') +
        ' Модуль беремо з таблиці значень.',
    };
  }),
  exercise('trig-double-sine', 'm-trig-a7', (rng) => {
    const [a, b, c] = rng.pick([
      [3, 4, 5],
      [5, 12, 13],
      [7, 24, 25],
      [8, 15, 17],
    ]);
    const sign = rng.pick([1, -1]);
    return {
      questionText: 'Обчисліть синус подвійного кута.',
      promptLatex:
        '\\sin x=' +
        fraction(a, c) +
        ',\\quad\\cos x=' +
        fraction(b * sign, c) +
        ',\\quad\\sin 2x=?',
      answer: fraction(2 * a * b * sign, c * c),
      distractors: [
        fraction(a * b * sign, c * c),
        fraction(-2 * a * b * sign, c * c),
        fraction(b * b - a * a, c * c),
      ],
      explanation:
        'Помножте sin x на cos x і подвойте добуток. У знаменнику буде ' +
        c +
        '², а в чисельнику ' +
        2 * a * b * sign +
        '.',
    };
  }),
  exercise('trig-tangent-double', 'm-trig-a29', (rng) => {
    const n = rng.int(2, 8) * rng.pick([-1, 1]),
      d = 1 + n * n;
    return {
      questionText: 'Знайдіть синус подвійного кута за тангенсом.',
      promptLatex: '\\tan x=' + n + ',\\quad\\sin 2x=?',
      answer: fraction(2 * n, d),
      distractors: [fraction(-2 * n, d), fraction(n, d), fraction(1 - n * n, d)],
      explanation:
        'У дробі 2 tg x / (1 + tg² x) отримуємо чисельник ' + 2 * n + ' та знаменник ' + d + '.',
    };
  }),
  exercise('int-sub-inner', 'm-int-18', (rng) => {
    const k = rng.int(2, 8);
    const inner = 'x^2+' + k;
    return {
      questionText: 'Яку первісну отримаємо після заміни змінної?',
      promptLatex: '\\int 2x\\cos(' + inner + ')\\,dx=?',
      answer: '\\sin(' + inner + ')+C',
      distractors: [
        '-\\sin(' + inner + ')+C',
        '2x\\sin(' + inner + ')+C',
        '\\cos(' + inner + ')+C',
      ],
      explanation:
        'Візьмемо t = x² + ' +
        k +
        '. Тоді dt = 2x dx, залишається інтеграл від cos t. Поверніть x у sin t + C.',
    };
  }),
  exercise('int-sub-log', 'm-int-18', (rng) => {
    const k = rng.int(1, 9);
    const inner = 'x^2+' + k;
    return {
      questionText: 'Яка функція має вказану похідну? Виберіть загальну первісну.',
      promptLatex: '\\int\\frac{2x}{' + inner + '}\\,dx=?',
      answer: '\\ln(' + inner + ')+C',
      distractors: ['2\\ln(' + inner + ')+C', '\\frac{1}{' + inner + '}+C', '\\ln(2x)+C'],
      explanation:
        'Чисельник дорівнює похідній знаменника. Замініть t = x² + ' +
        k +
        '. Інтеграл dt/t дорівнює ln|t| + C, а t завжди додатне.',
    };
  }),
  exercise('int-parts-exp', 'm-int-19', (rng) => {
    const a = rng.int(2, 9);
    return {
      questionText: 'Проінтегруйте добуток частинами.',
      promptLatex: '\\int (x+' + a + ')e^x\\,dx=?',
      answer: '(x+' + (a - 1) + ')e^x+C',
      distractors: [a, a + 1, a + 2].map((n) => '(x+' + n + ')e^x+C'),
      explanation:
        'Візьміть u = x + ' +
        a +
        ', dv = eˣ dx. Тоді du = dx, v = eˣ. Від (x + ' +
        a +
        ')eˣ відніміть первісну eˣ, додайте C.',
    };
  }),
  exercise('int-parts-sin', 'm-int-19', (rng) => {
    const k = rng.int(2, 8);
    const v = k + 'x\\sin x',
      u = k + '\\cos x';
    return {
      questionText: 'Виберіть результат інтегрування частинами.',
      promptLatex: '\\int ' + k + 'x\\cos x\\,dx=?',
      answer: v + '+' + u + '+C',
      distractors: [v + '-' + u + '+C', v + '+C', '-' + v + '+' + u + '+C'],
      explanation:
        'Виберіть u = ' +
        k +
        'x, dv = cos x dx. Залишається відняти інтеграл від ' +
        k +
        'sin x. Два мінуси дають плюс перед косинусом.',
    };
  }),
  exercise('int-partial-fractions', 'm-int-20', (rng) => {
    const b = rng.int(1, 5),
      a = b + rng.int(2, 5);
    return {
      questionText: 'Який коефіцієнт A потрібний у розкладі на прості дроби?',
      promptLatex:
        '\\frac{1}{(x-' +
        a +
        ')(x-' +
        b +
        ')}=A\\left(\\frac{1}{x-' +
        a +
        '}-\\frac{1}{x-' +
        b +
        '}\\right),\\quad A=?',
      answer: fraction(1, a - b),
      distractors: [fraction(-1, a - b), String(a - b), String(b - a)],
      explanation:
        'Після зведення до спільного знаменника в чисельнику маємо A·(' +
        a +
        ' − ' +
        b +
        '). Щоб отримати 1, потрібно A = 1/' +
        (a - b) +
        '. Рівність розглядаємо при x ≠ ' +
        a +
        ' та x ≠ ' +
        b +
        '.',
    };
  }),
  exercise('int-linear-combination', 'm-int-15', (rng) => {
    const a = rng.int(2, 6),
      b = rng.int(2, 9);
    const start = a + 'x^3',
      end = b + '\\sin x+C';
    return {
      questionText: 'Розділіть суму на два інтеграли та знайдіть первісну.',
      promptLatex: '\\int(' + 3 * a + 'x^2+' + b + '\\cos x)\\,dx=?',
      answer: start + '+' + end,
      distractors: [start + '-' + end, 3 * a + 'x^3+' + end, start + '+' + b + '\\cos x+C'],
      explanation:
        'Первісна від ' +
        3 * a +
        'x² дорівнює ' +
        a +
        'x³, а від ' +
        b +
        'cos x — ' +
        b +
        'sin x. Збережіть плюс між доданками та додайте сталу.',
    };
  }),
];
