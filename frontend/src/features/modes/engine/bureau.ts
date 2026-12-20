import { createRng } from '../../../engine/prng';

export interface BureauBoardChallenge {
  evidenceCode: string;
  clueSummary: string;
  nodes: Array<{ id: string; label: string; tag: string }>;
  correctNodeId: string;
}

const BUREAU_BOARDS: Array<{
  clueSummary: string;
  correctTag: string;
  nodes: Array<{ id: string; label: string; tag: string }>;
}> = [
  {
    clueSummary:
      'Радар зафіксував швидкість 90 км/год на всій дистанції. Знайдіть свідчення, що суперечить фізиці!',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Свідок А · «Я їхав 2 год і подолав 120 км»', tag: 'БРЕХНЯ' },
      {
        id: 'n2',
        label: 'Свідок Б · «Я був на станції за 45 км, доїхав за 0,5 год»',
        tag: 'АЛІБІ Б',
      },
      { id: 'n3', label: 'Свідок В · «Світло вимкнули рівно о 21:00»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Лічильник у лабораторії показав потужність нагрівача 220 Вт при напрузі 220 В. Хто дає хибні дані?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Звіт А · «Струм у колі становив рівно 1 А»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Звіт Б · «Прилад споживав 0,5 А при 220 В»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'Звіт В · «Опір спіралі склав 220 Ом»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Креслення свідка описує трикутну раму сейфа. У якій версії порушено нерівність трикутника?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Версія А · «Сторони рами: 5 см, 6 см і 9 см»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Версія Б · «Сторони рами: 6 см, 8 см і 10 см»', tag: 'АЛІБІ Б' },
      { id: 'n3', label: 'Версія В · «Сторони рами: 3 см, 4 см і 8 см»', tag: 'БРЕХНЯ' },
    ],
  },
  {
    clueSummary:
      'Камера показала, що візок масою 4 кг стояв нерухомо (v = 0). Де в протоколі підробка?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Запис А · «Імпульс візка дорівнював 0 кг·м/с»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Запис Б · «Кінетична енергія візка була 50 Дж»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'Запис В · «Сила тяжіння діяла вертикально вниз»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Експертиза виміряла злиток: маса m = 2 кг, об’єм V = 0,002 м³. Яка картка суперечить густині?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Картка А · «Густина зразка становить 2000 кг/м³»', tag: 'БРЕХНЯ' },
      { id: 'n2', label: 'Картка Б · «Зразок має густину води — 1000 кг/м³»', tag: 'АЛІБІ Б' },
      { id: 'n3', label: 'Картка В · «Сила тяжіння близько 20 Н»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary: 'Геодезист перевірив кути трикутної ділянки. Яке свідчення геометрично неможливе?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'План А · «Кути ділянки: 50°, 60° та 70°»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'План Б · «Кути ділянки: 65°, 75° та 50°»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'План В · «Один із кутів прямий — 90°»', tag: 'АЛІБІ В' },
    ],
  },
];

export function generateBureauBoardChallenge(
  roundIndex: number,
  seed: number,
): BureauBoardChallenge {
  const rng = createRng(seed + roundIndex * 2311);
  const template = BUREAU_BOARDS[(roundIndex + rng.int(0, 5)) % BUREAU_BOARDS.length];
  const shuffled = rng.shuffle([...template.nodes]).map((n, idx) => ({
    ...n,
    tag: `АЛІБІ ${['А', 'Б', 'В'][idx]}`,
    isTarget: n.tag === template.correctTag,
  }));
  const correct = shuffled.find((n) => n.isTarget) ?? shuffled[0];
  return {
    evidenceCode: `ДОКАЗ #${101 + roundIndex}`,
    clueSummary: template.clueSummary,
    nodes: shuffled.map(({ id, label, tag }) => ({ id, label, tag })),
    correctNodeId: correct.id,
  };
}
