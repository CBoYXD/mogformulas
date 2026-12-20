import { STUDY_CARDS } from '../../../data/curatedCatalog';
import { TOPIC_MAP } from '../../../data/topics';
import { BADGES, type GameProgress } from '../../../engine/games/rewards';
import type { SrsMap, FormulaItem } from '../../../types/curriculum';
import { stageOf, type Stage } from '../../memory/engine/mastery';
import { memoryReport } from '../../memory/engine/report';

export interface Prize {
  id: string;
  name: string;
  mark: string;
  description: string;
  open: boolean;
}

export interface Edition extends Prize {
  formula: FormulaItem;
  rank: Stage;
  serial: number;
}

export interface Artifact extends Prize {
  equation: string;
  progress: number;
  target: number;
}

const series = [
  {
    key: 'circle',
    name: 'Число π',
    mark: 'π',
    equation: '\\pi=\\frac{C}{d}',
    description: 'Відкрийте три картки з геометрії.',
    target: 3,
    qualifies: (card: Edition) => card.formula.topicId.startsWith('geo-'),
  },
  {
    key: 'gold',
    name: 'Золотий переріз',
    mark: 'φ',
    equation: '\\varphi=\\frac{1+\\sqrt{5}}{2}',
    description: 'Складіть п’ять різних формул без підказок у «Конструкторі».',
    target: 5,
    qualifies: (card: Edition) => card.rank >= 3,
  },
  {
    key: 'euler',
    name: 'Тотожність Ейлера',
    mark: 'e',
    equation: 'e^{i\\pi}+1=0',
    description: 'Доведіть три тригонометричні формули до рівня «Експерт».',
    target: 3,
    qualifies: (card: Edition) => card.rank >= 3 && card.formula.topicId.startsWith('alg-trig-'),
  },
  {
    key: 'light',
    name: 'Квант світла',
    mark: 'h',
    equation: 'E=h\\nu',
    description: 'Відновіть пропуски або складіть п’ять різних формул фізики.',
    target: 5,
    qualifies: (card: Edition) => card.rank >= 2 && card.formula.subject === 'physics',
  },
];

function artifactSet(unlocked: Edition[]): Artifact[] {
  return series.map(({ key, name, description, mark, equation, target, qualifies }) => {
    const progress = Math.min(unlocked.filter(qualifies).length, target);
    return {
      id: 'artifact:' + key,
      name,
      description,
      mark,
      equation,
      open: progress === target,
      progress,
      target,
    };
  });
}

function secrets(srs: SrsMap, unlocked: Edition[]): Prize[] {
  return [
    {
      id: 'secret:bridge',
      name: 'Два світи',
      mark: '∞',
      description: 'Відкрито картки і з математики, і з фізики.',
      open: new Set(unlocked.map((card) => card.formula.subject)).size === 2,
    },
    {
      id: 'secret:again',
      name: 'Другий шанс',
      mark: '↻',
      description: 'Після помилки ви двічі поспіль відповіли правильно.',
      open: unlocked.some(({ formula }) => srs[formula.id]?.memory?.recovered === true),
    },
    {
      id: 'secret:chain',
      name: 'Чиста серія',
      mark: 'Σ',
      description: 'П’ять правильних відповідей поспіль для однієї формули.',
      open: unlocked.some(({ formula }) => (srs[formula.id]?.memory?.bestStreak ?? 0) >= 5),
    },
    {
      id: 'secret:moon',
      name: 'Повний місяць',
      mark: '☾',
      description: 'Перша формула, яку вдалося згадати через місяць.',
      open: unlocked.some((card) => card.rank === 5),
    },
  ];
}

export function album(srs: SrsMap, games: GameProgress) {
  const report = memoryReport(srs);
  const cards: Edition[] = STUDY_CARDS.map((formula, index) => {
    const rank = stageOf(srs[formula.id]);
    return {
      id: 'card:' + formula.id,
      name: formula.title,
      mark: formula.subject === 'math' ? '∑' : 'λ',
      description: TOPIC_MAP[formula.topicId].title,
      open: rank > 0,
      rank,
      formula,
      serial: index + 1,
    };
  });
  const opened = cards.filter((card) => card.open);
  const artifacts = artifactSet(opened);
  const surprises = secrets(srs, opened);
  const medals: Prize[] = games.badges.map((id) => ({
    id: 'badge:' + id,
    name: BADGES[id].title,
    mark: BADGES[id].mark,
    description: 'Медальйон зі Скарбнички',
    open: true,
  }));
  const honors: Prize[] = report.groups
    .filter((group) => group.perfect)
    .map(({ id }) => ({
      id: 'topic:' + id,
      name: TOPIC_MAP[id].title,
      mark: '✦',
      description: 'Бездоганний марафон',
      open: true,
    }));
  const earned = new Map<string, Prize>();
  for (const item of [...opened, ...artifacts, ...surprises, ...medals, ...honors]) {
    if (item.open) earned.set(item.id, item);
  }
  return { report, cards, opened, artifacts, surprises, medals, honors, earned };
}

export type Album = ReturnType<typeof album>;

export function showcase(items: ReadonlyMap<string, Prize>, pinned: readonly string[]) {
  return pinned.flatMap((id) => items.get(id) ?? []);
}

export type SubjectFilter = 'math' | 'physics' | '';
export function cardList(cards: Edition[], subject: SubjectFilter, topic: string, owned: boolean) {
  return cards
    .filter(
      ({ formula, open }) =>
        (!owned || open) &&
        (!subject || formula.subject === subject) &&
        (!topic || formula.topicId === topic),
    )
    .sort((a, b) => b.rank - a.rank || a.serial - b.serial);
}
