import type { ProblemTemplate } from '../model';

export const algebra: ProblemTemplate[] = [
  {
    id: 'fsu-diff-squares',
    topicId: 'alg-fsu',
    subject: 'math',
    build: (rng, diff) => {
      const a = diff === 'easy' ? rng.int(8, 16) : rng.int(14, 32);
      const b = diff === 'easy' ? rng.int(2, a - 2) : rng.int(4, a - 3);
      const ans = (a - b) * (a + b);
      const numeric = rng.next() > 0.45;
      return {
        id: 'fsu-diff-squares',
        topicId: 'alg-fsu',
        subject: 'math',
        formulaId: 'm-fsu-3',
        difficulty: 1.3,
        title: 'Різниця квадратів',
        questionText: 'Обчисліть значення виразу за формулою скороченого множення:',
        promptLatex: `${a}^2 - ${b}^2 = ?`,
        answer: String(ans),
        numericAnswer: numeric ? String(ans) : undefined,
        distractors: [String((a - b) * (a - b)), String(a * a + b * b), String(2 * (a - b))],
        explanation: `(${a} − ${b})(${a} + ${b}) = ${a - b} · ${a + b} = ${ans}.`,
      };
    },
  },
  {
    id: 'fsu-square-sum',
    topicId: 'alg-fsu',
    subject: 'math',
    build: (rng) => {
      const sum = rng.int(5, 12);
      const prod = rng.int(2, Math.floor((sum * sum) / 4));
      const ans = sum * sum - 2 * prod;
      return {
        id: 'fsu-square-sum',
        topicId: 'alg-fsu',
        subject: 'math',
        formulaId: 'm-fsu-1',
        difficulty: 1.6,
        title: 'Квадрат суми',
        questionText: `Відомо, що a + b = ${sum} і ab = ${prod}. Знайдіть a² + b²:`,
        promptLatex: `a + b = ${sum},\\; ab = ${prod} \\implies a^2 + b^2 = ?`,
        answer: String(ans),
        distractors: [String(sum * sum + 2 * prod), String(sum * sum - prod), String(sum * sum)],
        explanation: `a² + b² = (a + b)² − 2ab = ${sum}² − 2·${prod} = ${sum * sum} − ${2 * prod} = ${ans}.`,
      };
    },
  },
  {
    id: 'powers-combine',
    topicId: 'alg-powers',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 5]);
      const m = rng.int(3, 6);
      const n = rng.int(2, 5);
      const k = m + n - rng.int(2, 4);
      const exp = m + n - k;
      const ans = Math.pow(base, exp);
      return {
        id: 'powers-combine',
        topicId: 'alg-powers',
        subject: 'math',
        formulaId: 'm-pow-1',
        difficulty: 1.3,
        title: 'Властивості степенів',
        questionText: 'Обчисліть значення дробу зі степенями:',
        promptLatex: `\\frac{${base}^{${m}} \\cdot ${base}^{${n}}}{${base}^{${k}}} = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [
          String(Math.pow(base, exp + 1)),
          String(base * exp),
          String(Math.pow(base, Math.max(1, exp - 1))),
        ],
        explanation: `${base}^(${m} + ${n} − ${k}) = ${base}^${exp} = ${ans}.`,
      };
    },
  },
  {
    id: 'powers-root-prod',
    topicId: 'alg-powers',
    subject: 'math',
    build: (rng) => {
      const x = rng.int(2, 9);
      const y = rng.int(2, 7);
      const p = rng.pick([2, 3, 5]);
      const a = x * x * p;
      const b = y * y * p;
      const ans = x * y * p;
      return {
        id: 'powers-root-prod',
        topicId: 'alg-powers',
        subject: 'math',
        formulaId: 'm-pow-8',
        difficulty: 1.5,
        title: 'Корінь із добутку',
        questionText: 'Обчисліть значення виразу:',
        promptLatex: `\\sqrt{${a} \\cdot ${b}} = ?`,
        answer: String(ans),
        distractors: [String(x + y), String(ans * p), String(x * y)],
        explanation: `√(${a}·${b}) = √(${x}²·${p} · ${y}²·${p}) = ${x}·${y}·${p} = ${ans}.`,
      };
    },
  },
  {
    id: 'quad-vieta',
    topicId: 'alg-quad',
    subject: 'math',
    build: (rng) => {
      const x1 = rng.int(-6, 8);
      const x2 = rng.int(-5, 9);
      const b = -(x1 + x2);
      const c = x1 * x2;
      const askSum = rng.next() > 0.45;
      const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
      const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      const ans = askSum ? x1 + x2 : c;
      return {
        id: 'quad-vieta',
        topicId: 'alg-quad',
        subject: 'math',
        formulaId: askSum ? 'm-quad-4' : 'm-quad-5',
        difficulty: 1.5,
        title: 'Теорема Вієта',
        questionText: askSum
          ? 'Знайдіть суму коренів рівняння x₁ + x₂:'
          : 'Знайдіть добуток коренів рівняння x₁ · x₂:',
        promptLatex: `x^2 ${signB}x ${signC} = 0,\\quad ${askSum ? 'x_1+x_2' : 'x_1 x_2'}=?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(-ans), String(askSum ? c : x1 + x2), String(ans + 2)],
        explanation: askSum
          ? `За теоремою Вієта x₁ + x₂ = −(${b}) = ${ans}.`
          : `За теоремою Вієта x₁ · x₂ = ${c}.`,
      };
    },
  },
  {
    id: 'quad-discriminant-vertex',
    topicId: 'alg-quad',
    subject: 'math',
    build: (rng) => {
      const a = rng.pick([1, 2]);
      const x0 = rng.int(-5, 6);
      const b = -2 * a * x0;
      const c = rng.int(-8, 8);
      const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
      const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      return {
        id: 'quad-discriminant-vertex',
        topicId: 'alg-quad',
        subject: 'math',
        formulaId: 'm-quad-7',
        difficulty: 1.4,
        title: 'Вершина параболи',
        questionText: 'Знайдіть абсцису x₀ вершини параболи:',
        promptLatex: `y = ${a === 1 ? '' : a}x^2 ${signB}x ${signC},\\quad x_0=?`,
        answer: String(x0),
        distractors: [String(-x0), String(2 * x0), String(b)],
        explanation: `x₀ = −b/(2a) = −(${b})/(2·${a}) = ${x0}.`,
      };
    },
  },
  {
    id: 'prog-arith-nth',
    topicId: 'alg-prog',
    subject: 'math',
    build: (rng) => {
      const a1 = rng.int(-5, 12);
      const d = rng.int(2, 7);
      const n = rng.int(6, 15);
      const an = a1 + (n - 1) * d;
      return {
        id: 'prog-arith-nth',
        topicId: 'alg-prog',
        subject: 'math',
        formulaId: 'm-prog-1',
        difficulty: 1.4,
        title: 'Арифметична прогресія',
        questionText: `Дано арифметичну прогресію: a₁ = ${a1}, різниця d = ${d}. Знайдіть a_${n}:`,
        promptLatex: `a_1 = ${a1},\\; d = ${d} \\implies a_{${n}} = ?`,
        answer: String(an),
        numericAnswer: rng.next() > 0.5 ? String(an) : undefined,
        distractors: [String(a1 + n * d), String(a1 + (n - 2) * d), String(an + d)],
        explanation: `a_${n} = a₁ + (${n} − 1)·d = ${a1} + ${n - 1}·${d} = ${an}.`,
      };
    },
  },
  {
    id: 'prog-geom-sum',
    topicId: 'alg-prog',
    subject: 'math',
    build: (rng) => {
      const denom = rng.pick([2, 3, 4]); // q = 1/denom
      const k = rng.int(2, 8);
      const b1 = k * (denom - 1);
      const sum = k * denom;
      return {
        id: 'prog-geom-sum',
        topicId: 'alg-prog',
        subject: 'math',
        formulaId: 'm-prog-8',
        difficulty: 1.7,
        title: 'Нескінченна геометрична прогресія',
        questionText: `Знайдіть суму нескінченно спадної геометричної прогресії, якщо b₁ = ${b1}, q = 1/${denom}:`,
        promptLatex: `b_1 = ${b1},\\; q = \\frac{1}{${denom}} \\implies S = ?`,
        answer: String(sum),
        distractors: [String(b1 * denom), String(sum + denom), String(b1)],
        explanation: `S = b₁ / (1 − q) = ${b1} / (1 − 1/${denom}) = ${b1} / (${denom - 1}/${denom}) = ${sum}.`,
      };
    },
  },
  {
    id: 'log-eval',
    topicId: 'alg-log',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 4, 5]);
      const exp = rng.int(2, base === 2 ? 6 : 4);
      const val = Math.pow(base, exp);
      return {
        id: 'log-eval',
        topicId: 'alg-log',
        subject: 'math',
        formulaId: 'm-log-1',
        difficulty: 1.4,
        title: 'Обчислення логарифма',
        questionText: 'Знайдіть значення логарифма:',
        promptLatex: `\\log_{${base}} ${val} = ?`,
        answer: String(exp),
        numericAnswer: rng.next() > 0.5 ? String(exp) : undefined,
        distractors: [String(exp + 1), String(Math.max(1, exp - 1)), String(val / base)],
        explanation: `${base}^${exp} = ${val}, отже log_${base}(${val}) = ${exp}.`,
      };
    },
  },
  {
    id: 'log-sum',
    topicId: 'alg-log',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 6]);
      const k = rng.int(1, 3);
      const target = Math.pow(base, k);
      const a = rng.pick([2, 3, 4, 5]);
      const b = target / a;
      if (!Number.isInteger(b) || b <= 1) {
        const x = base * base;
        return {
          id: 'log-sum',
          topicId: 'alg-log',
          subject: 'math',
          formulaId: 'm-log-3',
          difficulty: 1.6,
          title: 'Сума логарифмів',
          questionText: 'Обчисліть суму логарифмів:',
          promptLatex: `\\log_{${base}} ${base} + \\log_{${base}} ${x} = ?`,
          answer: '3',
          distractors: ['2', '4', String(base)],
          explanation: `log_${base}(${base}·${x}) = log_${base}(${base}³) = 3.`,
        };
      }
      return {
        id: 'log-sum',
        topicId: 'alg-log',
        subject: 'math',
        formulaId: 'm-log-3',
        difficulty: 1.6,
        title: 'Сума логарифмів',
        questionText: 'Обчисліть суму логарифмів:',
        promptLatex: `\\log_{${base}} ${a} + \\log_{${base}} ${b} = ?`,
        answer: String(k),
        distractors: [String(k + 1), String(k + 2), String(a + b)],
        explanation: `log_${base}(${a}·${b}) = log_${base}(${target}) = ${k}.`,
      };
    },
  },
];
