import type { ProblemTemplate } from '../model';
import { PYTHAGOREAN_TRIPLES } from './triangleLengths';

export const functions: ProblemTemplate[] = [
  {
    id: 'trig-pyth',
    topicId: 'alg-trig-base',
    subject: 'math',
    build: (rng) => {
      const [a, b, c] = rng.pick(PYTHAGOREAN_TRIPLES);
      const ans = `${b}/${c}`;
      return {
        id: 'trig-pyth',
        topicId: 'alg-trig-base',
        subject: 'math',
        formulaId: 'm-trig-b1',
        difficulty: 1.6,
        title: 'Основна тригонометрична тотожність',
        questionText: `Дано sin α = ${a}/${c} (кут α у І чверті). Знайдіть cos α:`,
        promptLatex: `\\sin\\alpha = \\frac{${a}}{${c}},\\; 0 < \\alpha < \\frac{\\pi}{2} \\implies \\cos\\alpha = ?`,
        answer: `\\frac{${b}}{${c}}`,
        isLatex: true,
        distractors: [`\\frac{${c - a}}{${c}}`, `\\frac{${a}}{${b}}`, `-\\frac{${b}}{${c}}`],
        explanation: `cos α = √(1 − sin²α) = √(1 − ${a * a}/${c * c}) = √(${b * b}/${c * c}) = ${ans}.`,
      };
    },
  },
  {
    id: 'trig-deg-rad',
    topicId: 'alg-trig-base',
    subject: 'math',
    build: (rng) => {
      const deg = rng.pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]);
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      const g = gcd(deg, 180);
      const num = deg / g;
      const den = 180 / g;
      const ansLatex =
        den === 1
          ? `${num}\\pi`
          : num === 1
            ? `\\frac{\\pi}{${den}}`
            : `\\frac{${num}\\pi}{${den}}`;
      return {
        id: 'trig-deg-rad',
        topicId: 'alg-trig-base',
        subject: 'math',
        formulaId: 'm-trig-b7',
        difficulty: 1.3,
        title: 'Градуси та радіани',
        questionText: `Переведіть кут ${deg}° у радіанну міру:`,
        promptLatex: `${deg}^\\circ = ?\\;\\text{рад}`,
        answer: ansLatex,
        isLatex: true,
        distractors: [
          `\\frac{${num + 1}\\pi}{${den}}`,
          `\\frac{\\pi}{${den + 1}}`,
          `\\frac{${den}\\pi}{${num}}`,
        ],
        explanation: `${deg}° · π / 180° = ${num}π/${den}.`,
      };
    },
  },
  {
    id: 'trig-double-cos',
    topicId: 'alg-trig-adv',
    subject: 'math',
    build: (rng) => {
      const num = rng.pick([1, 2, 3]);
      const den = rng.pick([4, 5]);
      // cos(2a) = 1 - 2 sin^2(a)
      const valNum = den * den - 2 * num * num;
      const valDen = den * den;
      const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
      const g = gcd(valNum, valDen);
      const sNum = valNum / g;
      const sDen = valDen / g;
      const ans = sNum < 0 ? `-\\frac{${Math.abs(sNum)}}{${sDen}}` : `\\frac{${sNum}}{${sDen}}`;
      return {
        id: 'trig-double-cos',
        topicId: 'alg-trig-adv',
        subject: 'math',
        formulaId: 'm-trig-a9',
        difficulty: 1.8,
        title: 'Косинус подвійного кута',
        questionText: `Обчисліть cos 2α, якщо sin α = ${num}/${den}:`,
        promptLatex: `\\sin\\alpha = \\frac{${num}}{${den}} \\implies \\cos 2\\alpha = ?`,
        answer: ans,
        isLatex: true,
        // Wrong sign, missing factor of two, or stopping at the square.
        // Keep the choices numerically distinct even when sin α is one half.
        distractors: [
          sNum < 0 ? ans.slice(1) : '-' + ans,
          `\\frac{${den * den - num * num}}{${den * den}}`,
          `\\frac{${num * num}}{${den * den}}`,
        ],
        explanation: `cos 2α = 1 − 2sin²α = 1 − 2·(${num}/${den})² = ${sNum}/${sDen}.`,
      };
    },
  },
  {
    id: 'deriv-point',
    topicId: 'alg-deriv',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(2, 6);
      const b = rng.int(1, 9);
      const c = rng.int(1, 11);
      const x0 = rng.int(1, 5);
      const ans = 2 * a * x0 + b;
      return {
        id: 'deriv-point',
        topicId: 'alg-deriv',
        subject: 'math',
        formulaId: 'm-der-2',
        difficulty: 1.6,
        title: 'Похідна в точці',
        questionText: `Обчисліть значення похідної f'(${x0}) для функції:`,
        promptLatex: `f(x) = ${a}x^2 + ${b}x - ${c}, \\quad f'(${x0}) = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(a * x0 + b), String(2 * a * x0), String(a * x0 * x0 + b * x0)],
        explanation: `f'(x) = ${2 * a}x + ${b} ⇒ f'(${x0}) = ${2 * a}·${x0} + ${b} = ${ans}.`,
      };
    },
  },
  {
    id: 'integ-definite',
    topicId: 'alg-integ',
    subject: 'math',
    build: (rng) => {
      const k = rng.int(1, 4) * 3; // divisible by 3 -> 3*x^2 gives integer x^3
      const a = rng.int(0, 2);
      const b = a + rng.int(1, 3);
      const coef = k / 3;
      const ans = coef * (b * b * b - a * a * a);
      return {
        id: 'integ-definite',
        topicId: 'alg-integ',
        subject: 'math',
        formulaId: 'm-int-9',
        difficulty: 1.8,
        title: 'Визначений інтеграл',
        questionText: 'Обчисліть визначений інтеграл за формулою Ньютона — Лейбніца:',
        promptLatex: `\\int_{${a}}^{${b}} ${k}x^2\\,dx = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(k * (b * b - a * a)), String(coef * b * b), String(ans + k)],
        explanation: `Первісна F(x) = ${coef}x³. F(${b}) − F(${a}) = ${coef}·(${b}³ − ${a}³) = ${ans}.`,
      };
    },
  },
  {
    id: 'comb-choose',
    topicId: 'alg-comb',
    subject: 'math',
    build: (rng) => {
      const n = rng.int(5, 9);
      const k = rng.pick([2, 3]);
      const comb = k === 2 ? (n * (n - 1)) / 2 : (n * (n - 1) * (n - 2)) / 6;
      return {
        id: 'comb-choose',
        topicId: 'alg-comb',
        subject: 'math',
        formulaId: 'm-comb-3',
        difficulty: 1.6,
        title: 'Комбінації Cₙᵏ',
        questionText: `Скількома способами можна обрати ${k} гравці з ${n} кандидатів?`,
        promptLatex: `C_{${n}}^{${k}} = ?`,
        answer: String(comb),
        numericAnswer: rng.next() > 0.5 ? String(comb) : undefined,
        distractors: [String(n * (n - 1)), String(n * k), String(comb + n)],
        explanation: `C_${n}^${k} = ${n}! / (${k}!·${n - k}!) = ${comb}.`,
      };
    },
  },
];
