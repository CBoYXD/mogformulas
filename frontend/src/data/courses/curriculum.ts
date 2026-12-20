import { TOPICS } from '../topics';
import { STUDY_CARDS, STUDY_CARD_MAP } from '../curatedCatalog';
import { angles, identities } from './trigonometry';
import { integration } from './integrals';
import { algebra } from './algebra';
import { physics } from './physics';
import { geometry } from './geometry';
import type { Course, Lesson } from './model';
import type { Position } from '../../engine/progress/lessons';

const lessons: Record<string, Lesson[]> = {
  ...algebra,
  ...geometry,
  ...physics,
  'alg-trig-base': angles,
  'alg-trig-adv': identities,
  'alg-integ': integration,
};

const titles: Record<string, string> = {
  'alg-fsu': 'Многочлени та пропорції',
  'alg-quad': 'Квадратні рівняння й прямі',
  'alg-prog': 'Прогресії',
  'alg-num': 'Дроби й відсотки',
  'alg-linear': 'Лінійні рівняння й системи',
  'alg-rat': 'Раціональні вирази й нерівності',
  'alg-func': 'Графіки функцій',
  'alg-fn10': 'Властивості функцій',
  'alg-log': 'Логарифми та степені',
  'alg-trig-base': 'Основи тригонометрії',
  'alg-trig-adv': 'Тригонометричні формули',
  'alg-deriv': 'Похідні',
  'alg-integ': 'Інтеграли',
  'alg-comb': 'Комбінаторика та ймовірність',
  'geo-angles': 'Кути й паралельні прямі',
  'geo-tri': 'Трикутники',
  'geo-quad': 'Чотирикутники й многокутники',
  'geo-circ': 'Коло та круг',
  'geo-vec': 'Вектори й координати',
  'geo-transf': 'Перетворення площини',
  'geo-space': 'Прямі та площини у просторі',
  'geo-stereo-poly': 'Многогранники',
  'geo-stereo-round': 'Тіла обертання',
  'phy-cons': 'Робота та закони збереження',
  'phy-estat': 'Електростатика',
  'phy-media': 'Струм у різних середовищах',
  'phy-emw': 'Електромагнітні хвилі',
  'phy-opt': 'Оптика',
  'phy-rel-q': 'Відносність і квантова фізика',
};

// Keep the entire catalogue accessible, including foundations excluded from rated questions.
export const COURSES: Course[] = TOPICS.map((topic) => ({
  ...topic,
  title: titles[topic.id] ?? topic.title,
  lessons: lessons[topic.id] ?? [],
  formulas: STUDY_CARDS.filter((f) => f.topicId === topic.id),
}));
export const courseMap = new Map(COURSES.map((c) => [c.id, c]));

// Applications without a dedicated reference reuse the formula they practise.
export function mainFormula(lesson: Lesson) {
  return (
    lesson.references?.find((id) => STUDY_CARD_MAP[id]) ??
    lesson.quiz.find((q) => q.formulaId && STUDY_CARD_MAP[q.formulaId])?.formulaId
  );
}

export function positionFor(topicId?: string, formulaId?: string): Position | undefined {
  const target = formulaId && STUDY_CARD_MAP[formulaId];
  const course = courseMap.get((target && target.topicId) || topicId || '');
  if (!course?.lessons.length) return;
  const lesson =
    course.lessons.find((l) => target && l.references?.includes(target.id)) ?? course.lessons[0];
  return {
    topicId: course.id,
    lessonId: lesson.id,
    section: target ? 'formulas' : 'explain',
    formulaId: target ? target.id : undefined,
  };
}

export function resolvePosition(position?: Position) {
  const course = courseMap.get(position?.topicId || '');
  const lesson = course?.lessons.find((l) => l.id === position?.lessonId);
  return course && lesson ? { course, lesson } : undefined;
}

export function ukCount(n: number, one: string, few: string, many: string) {
  const k = n % 10;
  return (
    n +
    ' ' +
    (n % 100 >= 11 && n % 100 <= 14 ? many : k === 1 ? one : k >= 2 && k <= 4 ? few : many)
  );
}

export function lessonCount(n: number) {
  return ukCount(n, 'урок', 'уроки', 'уроків');
}

export function formulaCount(n: number) {
  return ukCount(n, 'формула', 'формули', 'формул');
}
