import type { ProblemTemplate } from '../model';
import { PYTHAGOREAN_TRIPLES } from './triangleLengths';

export const geometry: ProblemTemplate[] = [
  {
    id: 'geo-tri-pyth',
    topicId: 'geo-tri',
    subject: 'math',
    build: (rng) => {
      const [a, b, c] = rng.pick(PYTHAGOREAN_TRIPLES);
      const askHyp = rng.next() > 0.45;
      const ans = askHyp ? c : b;
      return {
        id: 'geo-tri-pyth',
        topicId: 'geo-tri',
        subject: 'math',
        formulaId: 'm-tri-2',
        difficulty: 1.3,
        title: 'Теорема Піфагора',
        questionText: askHyp
          ? `Катети прямокутного трикутника дорівнюють ${a} см і ${b} см. Знайдіть гіпотенузу:`
          : `Гіпотенуза прямокутного трикутника ${c} см, один із катетів ${a} см. Знайдіть другий катет:`,
        promptLatex: askHyp ? `c = \\sqrt{${a}^2 + ${b}^2} = ?` : `b = \\sqrt{${c}^2 - ${a}^2} = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [
          String(askHyp ? a + b : c - a),
          String(ans + 2),
          String(Math.max(1, ans - 2)),
        ],
        explanation: askHyp
          ? `c = √(${a}² + ${b}²) = √${a * a + b * b} = ${c} см.`
          : `b = √(${c}² − ${a}²) = √${c * c - a * a} = ${b} см.`,
      };
    },
  },
  {
    id: 'geo-tri-area',
    topicId: 'geo-tri',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(4, 14) * 2;
      const h = rng.int(3, 13);
      const s = (a * h) / 2;
      return {
        id: 'geo-tri-area',
        topicId: 'geo-tri',
        subject: 'math',
        formulaId: 'm-tri-3',
        difficulty: 1.2,
        title: 'Площа трикутника',
        questionText: `Основа трикутника a = ${a} см, висота h = ${h} см. Знайдіть площу S (у см²):`,
        promptLatex: `S = \\frac{1}{2} \\cdot ${a} \\cdot ${h} = ?`,
        answer: String(s),
        distractors: [String(a * h), String(s + h), String(a + h)],
        explanation: `S = ½ · a · h = ½ · ${a} · ${h} = ${s} см².`,
      };
    },
  },
  {
    id: 'geo-trapezoid',
    topicId: 'geo-quad',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(4, 12);
      const b = a + rng.int(2, 8) * 2;
      const h = rng.int(3, 10);
      const s = ((a + b) / 2) * h;
      return {
        id: 'geo-trapezoid',
        topicId: 'geo-quad',
        subject: 'math',
        formulaId: 'm-quad-g6',
        difficulty: 1.4,
        title: 'Площа трапеції',
        questionText: `Основи трапеції дорівнюють ${a} см і ${b} см, висота — ${h} см. Знайдіть площу трапеції (у см²):`,
        promptLatex: `S = \\frac{${a} + ${b}}{2} \\cdot ${h} = ?`,
        answer: String(s),
        numericAnswer: rng.next() > 0.5 ? String(s) : undefined,
        distractors: [String((a + b) * h), String((a * b) / 2), String(s + h)],
        explanation: `S = (${a} + ${b}) / 2 · ${h} = ${(a + b) / 2} · ${h} = ${s} см².`,
      };
    },
  },
  {
    id: 'geo-circle-area',
    topicId: 'geo-circ',
    subject: 'math',
    build: (rng) => {
      const r = rng.int(3, 12);
      const askArea = rng.next() > 0.4;
      const coef = askArea ? r * r : 2 * r;
      return {
        id: 'geo-circle-area',
        topicId: 'geo-circ',
        subject: 'math',
        formulaId: askArea ? 'm-circ-2' : 'm-circ-1',
        difficulty: 1.3,
        title: askArea ? 'Площа круга' : 'Довжина кола',
        questionText: askArea
          ? `Знайдіть площу круга радіуса R = ${r} см (у відповіді залиште π):`
          : `Знайдіть довжину кола радіуса R = ${r} см (у відповіді залиште π):`,
        promptLatex: `R = ${r} \\implies ${askArea ? 'S' : 'C'} = ?`,
        answer: `${coef}\\pi`,
        isLatex: true,
        distractors: [`${askArea ? 2 * r : r * r}\\pi`, `${r}\\pi`, `${coef + r}\\pi`],
        explanation: askArea
          ? `S = πR² = π·${r}² = ${coef}π см².`
          : `C = 2πR = 2π·${r} = ${coef}π см.`,
      };
    },
  },
  {
    id: 'geo-vec-dot',
    topicId: 'geo-vec',
    subject: 'math',
    build: (rng) => {
      const x1 = rng.int(-5, 7);
      const y1 = rng.int(-5, 7);
      const x2 = rng.int(-5, 7);
      const y2 = rng.int(-5, 7);
      const ans = x1 * x2 + y1 * y2;
      return {
        id: 'geo-vec-dot',
        topicId: 'geo-vec',
        subject: 'math',
        formulaId: 'm-vec-17',
        difficulty: 1.5,
        title: 'Скалярний добуток векторів',
        questionText: 'Знайдіть скалярний добуток векторів a · b:',
        promptLatex: `\\vec{a}(${x1};\\; ${y1}), \\quad \\vec{b}(${x2};\\; ${y2}),\\quad\\vec a\\cdot\\vec b=?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [
          String(x1 * y2 - y1 * x2),
          String(x1 * x2 - y1 * y2),
          String(x1 + x2 + y1 + y2),
        ],
        explanation: `a · b = (${x1})·(${x2}) + (${y1})·(${y2}) = ${x1 * x2} + ${y1 * y2} = ${ans}.`,
      };
    },
  },
  {
    id: 'geo-pyramid-vol',
    topicId: 'geo-stereo-poly',
    subject: 'math',
    build: (rng) => {
      const sBase = rng.int(4, 15) * 3;
      const h = rng.int(4, 12);
      const v = (sBase * h) / 3;
      return {
        id: 'geo-pyramid-vol',
        topicId: 'geo-stereo-poly',
        subject: 'math',
        formulaId: 'm-stp-5',
        difficulty: 1.5,
        title: 'Об’єм піраміди',
        questionText: `Площа основи піраміди S = ${sBase} см², а її висота H = ${h} см. Знайдіть об’єм піраміди (у см³):`,
        promptLatex: `V = \\frac{1}{3} \\cdot ${sBase} \\cdot ${h} = ?`,
        answer: String(v),
        distractors: [String(sBase * h), String((sBase * h) / 2), String(v + sBase)],
        explanation: `V = ⅓ · S_осн · H = ⅓ · ${sBase} · ${h} = ${v} см³.`,
      };
    },
  },
  {
    id: 'geo-cylinder-cone',
    topicId: 'geo-stereo-round',
    subject: 'math',
    build: (rng) => {
      const r = rng.int(2, 6);
      const h = rng.int(2, 5) * 3;
      const isCone = rng.next() > 0.5;
      const coef = isCone ? (r * r * h) / 3 : r * r * h;
      return {
        id: 'geo-cylinder-cone',
        topicId: 'geo-stereo-round',
        subject: 'math',
        formulaId: isCone ? 'm-str-3' : 'm-str-1',
        difficulty: 1.6,
        title: isCone ? 'Об’єм конуса' : 'Об’єм циліндра',
        questionText: isCone
          ? `Радіус основи конуса R = ${r} см, висота H = ${h} см. Знайдіть об’єм V:`
          : `Радіус основи циліндра R = ${r} см, висота H = ${h} см. Знайдіть об’єм V:`,
        promptLatex: `R = ${r},\\; H = ${h} \\implies V = ?`,
        answer: `${coef}\\pi`,
        isLatex: true,
        distractors: [
          `${isCone ? r * r * h : 2 * r * h}\\pi`,
          `${r * h}\\pi`,
          `${coef + r * r}\\pi`,
        ],
        explanation: isCone
          ? `V = ⅓·πR²H = ⅓·π·${r}²·${h} = ${coef}π см³.`
          : `V = πR²H = π·${r}²·${h} = ${coef}π см³.`,
      };
    },
  },
];
