import type { ProblemTemplate } from '../model';

export const wavesAndLight: ProblemTemplate[] = [
  {
    id: 'phy-emw-transformer',
    topicId: 'phy-emw',
    subject: 'physics',
    build: (rng) => {
      const u1 = rng.pick([220, 240, 120]);
      const k = rng.pick([2, 4, 5, 10]);
      const n2 = rng.int(2, 6) * 20;
      const n1 = n2 * k;
      const u2 = u1 / k;
      return {
        id: 'phy-emw-transformer',
        topicId: 'phy-emw',
        subject: 'physics',
        formulaId: 'p-emw-3',
        difficulty: 1.5,
        title: 'Трансформатор',
        questionText: `Первинна обмотка має ${n1} витків під напругою ${u1} В, вторинна — ${n2} витків. Яка напруга на вторинній обмотці (у В)?`,
        promptLatex: `\\frac{U_1}{U_2} = \\frac{N_1}{N_2} \\implies U_2 = ?`,
        answer: String(u2),
        distractors: [String(u1 * k), String(u2 * 2), String(u1 - n2)],
        explanation: `U₂ = U₁ · N₂ / N₁ = ${u1} · ${n2} / ${n1} = ${u2} В.`,
      };
    },
  },
  {
    id: 'phy-opt-lens',
    topicId: 'phy-opt',
    subject: 'physics',
    build: (rng) => {
      // 1/d + 1/f = 1/F with clean integers using (k*a, k*b) where a+b | a*b
      const pairs: Array<[number, number, number]> = [
        [30, 60, 20],
        [20, 20, 10],
        [15, 30, 10],
        [24, 40, 15],
        [30, 30, 15],
      ];
      const [d, f, bigF] = rng.pick(pairs);
      return {
        id: 'phy-opt-lens',
        topicId: 'phy-opt',
        subject: 'physics',
        formulaId: 'p-opt-2',
        difficulty: 1.7,
        title: 'Формула тонкої лінзи',
        questionText: `Предмет розташовано на відстані d = ${d} см від збиральної лінзи, а його дійсне зображення утворюється на відстані f = ${f} см. Знайдіть фокусну відстань F (у см):`,
        promptLatex: `\\frac{1}{F} = \\frac{1}{${d}} + \\frac{1}{${f}} \\implies F = ?`,
        answer: String(bigF),
        distractors: [String(d + f), String((d + f) / 2), String(Math.abs(f - d) || 5)],
        explanation: `1/F = 1/${d} + 1/${f} = 1/${bigF} ⇒ F = ${bigF} см.`,
      };
    },
  },
  {
    id: 'phy-rel-q-decay',
    topicId: 'phy-rel-q',
    subject: 'physics',
    build: (rng) => {
      const tHalf = rng.int(2, 6);
      const steps = rng.int(2, 4);
      const t = tHalf * steps;
      const mult = Math.pow(2, steps);
      const n0 = rng.int(2, 6) * mult;
      const n = n0 / mult;
      return {
        id: 'phy-rel-q-decay',
        topicId: 'phy-rel-q',
        subject: 'physics',
        formulaId: 'p-rq-5',
        difficulty: 1.6,
        title: 'Закон радіоактивного розпаду',
        questionText: `Період піврозпаду ізотопу T = ${tHalf} діб. Скільки з ${n0} млн ядер залишиться через t = ${t} діб (у млн)?`,
        promptLatex: `N = ${n0} \\cdot 2^{-${t}/${tHalf}} = ?`,
        answer: String(n),
        distractors: [String(n0 / steps), String(n * 2), String(Math.max(1, n - 1))],
        explanation: `Минуло ${t}/${tHalf} = ${steps} періоди піврозпаду: N = ${n0} / 2^${steps} = ${n} млн.`,
      };
    },
  },
];
