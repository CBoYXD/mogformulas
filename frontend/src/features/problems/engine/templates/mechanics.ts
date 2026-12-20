import type { ProblemTemplate } from '../model';

export const mechanics: ProblemTemplate[] = [
  {
    id: 'phy-scale-div',
    topicId: 'phy-measure',
    subject: 'physics',
    build: (rng) => {
      const step = rng.pick([1, 2, 5, 10]);
      const n = rng.pick([5, 10]);
      const x1 = rng.int(0, 4) * 10;
      const x2 = x1 + step * n;
      return {
        id: 'phy-scale-div',
        topicId: 'phy-measure',
        subject: 'physics',
        formulaId: 'p-meas-1',
        difficulty: 1.2,
        title: 'Ціна поділки приладу',
        questionText: `Між поділками ${x1} і ${x2} на шкалі приладу міститься ${n} проміжків. Яка ціна поділки?`,
        promptLatex: `c = \\frac{${x2} - ${x1}}{${n}} = ?`,
        answer: String(step),
        numericAnswer: rng.next() > 0.5 ? String(step) : undefined,
        distractors: [String(step * 2), String(step + n), String(x2 - x1)],
        explanation: `c = (${x2} − ${x1}) / ${n} = ${x2 - x1} / ${n} = ${step}.`,
      };
    },
  },
  {
    id: 'phy-kin-uniform',
    topicId: 'phy-kin',
    subject: 'physics',
    build: (rng) => {
      const v = rng.int(4, 24);
      const t = rng.int(3, 14);
      const s = v * t;
      const askSpeed = rng.next() > 0.55;
      return {
        id: 'phy-kin-uniform',
        topicId: 'phy-kin',
        subject: 'physics',
        formulaId: 'p-kin-1',
        difficulty: 1.2,
        title: askSpeed ? 'Швидкість руху' : 'Шлях при рівномірному русі',
        questionText: askSpeed
          ? `Тіло подолало ${s} м за ${t} с. Знайдіть швидкість руху v (у м/с):`
          : `Тіло рухається зі швидкістю ${v} м/с протягом ${t} с. Знайдіть шлях s (у м):`,
        promptLatex: askSpeed ? `v = \\frac{${s}}{${t}} = ?` : `s = ${v} \\cdot ${t} = ?`,
        answer: String(askSpeed ? v : s),
        numericAnswer: rng.next() > 0.5 ? String(askSpeed ? v : s) : undefined,
        distractors: askSpeed
          ? [String(s * t), String(v + t), String(v + 2)]
          : [String(Math.round(v / t) + 1), String(v + t), String(s + v)],
        explanation: askSpeed
          ? `v = s / t = ${s} / ${t} = ${v} м/с.`
          : `s = v · t = ${v} · ${t} = ${s} м.`,
      };
    },
  },
  {
    id: 'phy-kin-accel',
    topicId: 'phy-kin',
    subject: 'physics',
    build: (rng) => {
      const v0 = rng.int(2, 10);
      const a = rng.int(2, 6);
      const t = rng.int(2, 6) * 2;
      const s = v0 * t + (a * t * t) / 2;
      return {
        id: 'phy-kin-accel',
        topicId: 'phy-kin',
        subject: 'physics',
        formulaId: 'p-kin-3',
        difficulty: 1.6,
        title: 'Рівноприскорений рух',
        questionText: `Початкова швидкість тіла v₀ = ${v0} м/с, прискорення a = ${a} м/с². Який шлях воно пройде за t = ${t} с?`,
        promptLatex: `s = ${v0}\\cdot${t} + \\frac{${a}\\cdot${t}^2}{2} = ?`,
        answer: String(s),
        distractors: [String(v0 * t + a * t * t), String(v0 * t + a * t), String((a * t * t) / 2)],
        explanation: `s = v₀t + at²/2 = ${v0 * t} + ${(a * t * t) / 2} = ${s} м.`,
      };
    },
  },
  {
    id: 'phy-dyn-newton',
    topicId: 'phy-dyn',
    subject: 'physics',
    build: (rng) => {
      const m = rng.int(2, 16);
      const a = rng.int(2, 9);
      const f = m * a;
      const askMass = rng.next() > 0.6;
      return {
        id: 'phy-dyn-newton',
        topicId: 'phy-dyn',
        subject: 'physics',
        formulaId: 'p-dyn-1',
        difficulty: 1.2,
        title: 'Другий закон Ньютона',
        questionText: askMass
          ? `Під дією сили ${f} Н тіло набуває прискорення ${a} м/с². Знайдіть масу тіла m (у кг):`
          : `Тіло масою ${m} кг рухається з прискоренням ${a} м/с². Знайдіть рівнодійну силу F (у Н):`,
        promptLatex: askMass ? `m = \\frac{${f}}{${a}} = ?` : `F = ${m} \\cdot ${a} = ?`,
        answer: String(askMass ? m : f),
        numericAnswer: rng.next() > 0.5 ? String(askMass ? m : f) : undefined,
        distractors: askMass
          ? [String(f * a), String(m + a), String(m + 2)]
          : [String(m + a), String(f + m), String(Math.max(1, f - a))],
        explanation: askMass
          ? `m = F / a = ${f} / ${a} = ${m} кг.`
          : `F = m · a = ${m} · ${a} = ${f} Н.`,
      };
    },
  },
  {
    id: 'phy-stat-pressure',
    topicId: 'phy-stat',
    subject: 'physics',
    build: (rng) => {
      const rho = rng.pick([800, 1000]);
      const h = rng.int(2, 8);
      const pKpa = (rho * 10 * h) / 1000;
      return {
        id: 'phy-stat-pressure',
        topicId: 'phy-stat',
        subject: 'physics',
        formulaId: 'p-stat-3',
        difficulty: 1.5,
        title: 'Гідростатичний тиск',
        questionText: `Густина рідини ρ = ${rho} кг/м³, глибина h = ${h} м (g = 10 м/с²). Знайдіть тиск рідини (у кПа):`,
        promptLatex: `p = \\rho g h = ${rho} \\cdot 10 \\cdot ${h}\\,\\text{Па} = ?\\;\\text{кПа}`,
        answer: String(pKpa),
        distractors: [String(pKpa * 10), String(pKpa / 2), String(h * 10)],
        explanation: `p = ${rho} · 10 · ${h} = ${pKpa * 1000} Па = ${pKpa} кПа.`,
      };
    },
  },
  {
    id: 'phy-cons-ke',
    topicId: 'phy-cons',
    subject: 'physics',
    build: (rng) => {
      const m = rng.int(2, 10) * 2;
      const v = rng.int(2, 9);
      const ek = (m * v * v) / 2;
      return {
        id: 'phy-cons-ke',
        topicId: 'phy-cons',
        subject: 'physics',
        formulaId: 'p-cons-4',
        difficulty: 1.5,
        title: 'Кінетична енергія',
        questionText: `Тіло масою ${m} кг рухається зі швидкістю ${v} м/с. Знайдіть кінетичну енергію (у Дж):`,
        promptLatex: `E_{\\text{к}} = \\frac{${m} \\cdot ${v}^2}{2} = ?`,
        answer: String(ek),
        numericAnswer: rng.next() > 0.5 ? String(ek) : undefined,
        distractors: [String(m * v * v), String((m * v) / 2), String(m * v)],
        explanation: `E_к = mv²/2 = (${m} · ${v * v}) / 2 = ${ek} Дж.`,
      };
    },
  },
  {
    id: 'phy-osc-wave',
    topicId: 'phy-osc',
    subject: 'physics',
    build: (rng) => {
      const lam = rng.int(2, 12);
      const nu = rng.int(3, 15);
      const v = lam * nu;
      return {
        id: 'phy-osc-wave',
        topicId: 'phy-osc',
        subject: 'physics',
        formulaId: 'p-osc-4',
        difficulty: 1.3,
        title: 'Швидкість хвилі',
        questionText: `Довжина хвилі λ = ${lam} м, частота коливань ν = ${nu} Гц. Знайдіть швидкість поширення хвилі (у м/с):`,
        promptLatex: `v = \\lambda \\nu = ${lam} \\cdot ${nu} = ?`,
        answer: String(v),
        distractors: [String(lam + nu), String(v + lam), String(Math.round(nu / lam) + 1)],
        explanation: `v = λ · ν = ${lam} · ${nu} = ${v} м/с.`,
      };
    },
  },
];
