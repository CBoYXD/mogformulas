import type { ProblemTemplate } from '../model';

export const heatAndElectricity: ProblemTemplate[] = [
  {
    id: 'phy-mkt-boyle',
    topicId: 'phy-mkt',
    subject: 'physics',
    build: (rng) => {
      const p1 = rng.int(1, 4) * 100;
      const v1 = rng.int(2, 6);
      const k = rng.pick([2, 3]);
      const v2 = v1 * k;
      const p2 = (p1 * v1) / v2;
      return {
        id: 'phy-mkt-boyle',
        topicId: 'phy-mkt',
        subject: 'physics',
        formulaId: 'p-mkt-16',
        difficulty: 1.5,
        title: 'Ізотермічний процес',
        questionText: `За сталої температури тиск газу був ${p1} кПа при об’ємі ${v1} л. Яким стане тиск (у кПа), якщо об’єм збільшити до ${v2} л?`,
        promptLatex: `p_1 V_1 = p_2 V_2 \\implies p_2 = \\frac{${p1} \\cdot ${v1}}{${v2}} = ?`,
        answer: String(p2),
        distractors: [String(p1 * k), String(p2 + 50), String(p1 - 50)],
        explanation: `За законом Бойля — Маріотта p₂ = ${p1}·${v1}/${v2} = ${p2} кПа.`,
      };
    },
  },
  {
    id: 'phy-thermo-first-law',
    topicId: 'phy-thermo',
    subject: 'physics',
    build: (rng) => {
      const du = rng.int(10, 45) * 10;
      const work = rng.int(5, 25) * 10;
      const q = du + work;
      return {
        id: 'phy-thermo-first-law',
        topicId: 'phy-thermo',
        subject: 'physics',
        formulaId: 'p-th-4',
        difficulty: 1.4,
        title: 'Перший закон термодинаміки',
        questionText: `Газ отримав кількість теплоти Q = ${q} Дж і виконав роботу A = ${work} Дж. На скільки змінилась його внутрішня енергія ΔU (у Дж)?`,
        promptLatex: `Q = \\Delta U + A \\implies \\Delta U = ${q} - ${work} = ?`,
        answer: String(du),
        numericAnswer: rng.next() > 0.5 ? String(du) : undefined,
        distractors: [String(q + work), String(du + 20), String(Math.abs(du - 30))],
        explanation: `ΔU = Q − A = ${q} − ${work} = ${du} Дж.`,
      };
    },
  },
  {
    id: 'phy-estat-cap-energy',
    topicId: 'phy-estat',
    subject: 'physics',
    build: (rng) => {
      const c = rng.int(2, 8) * 2; // мкФ
      const u = rng.int(2, 5) * 10; // В
      // W = C * U^2 / 2 (uJ -> mJ: e.g. uJ = 0.5 * c * u^2)
      const wMicro = (c * u * u) / 2;
      return {
        id: 'phy-estat-cap-energy',
        topicId: 'phy-estat',
        subject: 'physics',
        formulaId: 'p-es-5',
        difficulty: 1.6,
        title: 'Енергія конденсатора',
        questionText: `Конденсатор ємністю C = ${c} мкФ заряджено до напруги U = ${u} В. Знайдіть енергію електричного поля (у мкДж):`,
        promptLatex: `W = \\frac{${c} \\cdot ${u}^2}{2} = ?\\;\\text{мкДж}`,
        answer: String(wMicro),
        distractors: [String(c * u * u), String((c * u) / 2), String(c * u)],
        explanation: `W = CU²/2 = (${c} · ${u * u}) / 2 = ${wMicro} мкДж.`,
      };
    },
  },
  {
    id: 'phy-dc-ohm',
    topicId: 'phy-dc',
    subject: 'physics',
    build: (rng) => {
      const i = rng.int(2, 12);
      const r = rng.int(3, 15);
      const u = i * r;
      const askU = rng.next() > 0.55;
      return {
        id: 'phy-dc-ohm',
        topicId: 'phy-dc',
        subject: 'physics',
        formulaId: 'p-dc-2',
        difficulty: 1.2,
        title: 'Закон Ома для ділянки кола',
        questionText: askU
          ? `Сила струму в резисторі опором ${r} Ом становить ${i} А. Знайдіть напругу U (у В):`
          : `Напруга на резисторі опором ${r} Ом становить ${u} В. Знайдіть силу струму I (у А):`,
        promptLatex: askU ? `U = ${i} \\cdot ${r} = ?` : `I = \\frac{${u}}{${r}} = ?`,
        answer: String(askU ? u : i),
        numericAnswer: rng.next() > 0.5 ? String(askU ? u : i) : undefined,
        distractors: askU
          ? [String(i + r), String(u + r), String(Math.round(r / i) + 2)]
          : [String(u * r), String(i + 2), String(r)],
        explanation: askU
          ? `U = I · R = ${i} · ${r} = ${u} В.`
          : `I = U / R = ${u} / ${r} = ${i} А.`,
      };
    },
  },
  {
    id: 'phy-dc-joule',
    topicId: 'phy-dc',
    subject: 'physics',
    build: (rng) => {
      const i = rng.int(2, 5);
      const r = rng.int(3, 10);
      const t = rng.int(2, 6);
      const q = i * i * r * t;
      return {
        id: 'phy-dc-joule',
        topicId: 'phy-dc',
        subject: 'physics',
        formulaId: 'p-dc-5',
        difficulty: 1.5,
        title: 'Закон Джоуля — Ленца',
        questionText: `По провіднику опором ${r} Ом протягом ${t} с тече струм ${i} А. Яка кількість теплоти виділиться (у Дж)?`,
        promptLatex: `Q = ${i}^2 \\cdot ${r} \\cdot ${t} = ?`,
        answer: String(q),
        distractors: [String(i * r * t), String(i * i * r), String(q + r * t)],
        explanation: `Q = I²Rt = ${i * i} · ${r} · ${t} = ${q} Дж.`,
      };
    },
  },
  {
    id: 'phy-media-electrolysis',
    topicId: 'phy-media',
    subject: 'physics',
    build: (rng) => {
      const k = rng.pick([1, 2, 3]); // мг/Кл
      const i = rng.int(2, 5);
      const t = rng.int(5, 12) * 10;
      const m = k * i * t;
      return {
        id: 'phy-media-electrolysis',
        topicId: 'phy-media',
        subject: 'physics',
        formulaId: 'p-med-3',
        difficulty: 1.5,
        title: 'Перший закон Фарадея для електролізу',
        questionText: `Електрохімічний еквівалент речовини k = ${k} мг/Кл, струм I = ${i} А, час t = ${t} с. Яка маса речовини виділиться (у мг)?`,
        promptLatex: `m = kIt = ${k} \\cdot ${i} \\cdot ${t} = ?\\;\\text{мг}`,
        answer: String(m),
        distractors: [String(k * i), String(m * 2), String(m + t)],
        explanation: `m = k · I · t = ${k} · ${i} · ${t} = ${m} мг.`,
      };
    },
  },
  {
    id: 'phy-mag-ampere',
    topicId: 'phy-mag',
    subject: 'physics',
    build: (rng) => {
      const b = rng.pick([2, 3, 4]); // 0.1*b Тл -> wait keep clean ints or 0.5
      const i = rng.int(2, 8);
      const l = rng.int(2, 5);
      const f = b * i * l;
      return {
        id: 'phy-mag-ampere',
        topicId: 'phy-mag',
        subject: 'physics',
        formulaId: 'p-mag-1',
        difficulty: 1.4,
        title: 'Сила Ампера',
        questionText: `Провідник завдовжки ${l} м зі струмом ${i} А розміщено перпендикулярно до ліній магнітного поля з індукцією B = ${b} Тл. Знайдіть силу Ампера (у Н):`,
        promptLatex: `F_A = BIl\\sin 90^\\circ = ${b}\\cdot${i}\\cdot${l} = ?`,
        answer: String(f),
        distractors: [String(b * i), String(f + l), String(i * l)],
        explanation: `F_A = B · I · l · sin 90° = ${b} · ${i} · ${l} · 1 = ${f} Н.`,
      };
    },
  },
];
