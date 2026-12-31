import {
  STUDY_CARDS,
  STUDY_CARD_MAP,
  CORE_FORMULAS,
  CORE_FORMULA_MAP,
} from '../../data/curatedCatalog';
import { courseMap } from '../../data/courses/curriculum';
import { resolveRelation } from '../formulaContract';
import { getFormulaPriority } from '../srs';
import type { FormulaItem, SrsMap } from '../../types/curriculum';
import type { Mode } from '../../types/assistant';

// Lessons and personal review also include cards outside the classic exam pool.
const guideFormulas = [...CORE_FORMULAS, ...STUDY_CARDS.filter((f) => !CORE_FORMULA_MAP[f.id])];

export function findGuideFormula(id: string) {
  return Object.hasOwn(STUDY_CARD_MAP, id) ? STUDY_CARD_MAP[id] : undefined;
}

export function inferMode(question: string): Mode {
  if (/план/i.test(question)) return 'plan';
  if (/помил/i.test(question)) return 'mistake';
  if (/лише підказ/i.test(question)) return 'socratic';
  if (/перевір/i.test(question)) return 'check';
  if (/запам/i.test(question)) return 'memory';
  if (/вправ/i.test(question)) return 'practice';
  return 'explain';
}

const helpers: Record<string, string> = {
  'm-trig-a7':
    'У формулі sin(α + β) візьміть два однакові кути. Доданки збігаються, звідси й множник 2.',
  'm-trig-a8':
    'Подвійний кут — це α + α. У формулі косинуса суми знак мінус, обидва добутки стають квадратами.',
  'm-trig-a9':
    'При α = 0 ліва частина дорівнює 1. Варіант 1 − 2cos²α дав би −1. Ця підстановка допомагає знайти переплутаний знак.',
  'm-trig-a10':
    'Перевірте знак на α = 45°. Тангенс 90° не існує, тому знаменник має дорівнювати нулю. Це дає 1 − tan²α.',
  'm-trig-a11':
    'Відновіть обидві форми cos 2α. Перенесіть одиницю й поділіть на 2. При α = 0 квадрат синуса має занулитися.',
  'm-trig-a27':
    'При α = 0 маємо sin²0 = 0. Щоб у чисельнику вийшов нуль, від одиниці відніміть косинус. Знак самого синуса визначайте за чвертю α/2.',
  'm-trig-a28':
    'При α = 0 маємо cos²0 = 1. Для цього чисельник має дорівнювати двом. Отже, до одиниці додаємо косинус.',
  'm-trig-a29':
    'Запишіть t = tan α. Для обох дробів знаменник 1 + t². При α = 45° маємо t = 1, тому чисельник для sin 90° дорівнює 2, а для cos 90° — нулю.',
  'm-ext-4':
    'При α = 0 синус дорівнює нулю, тому під його коренем стоїть 1 − cos α. Для косинуса беріть плюс. Знак поза коренем визначає чверть саме α/2.',
  'm-der-13':
    'Похідну беремо по черзі. У кожному доданку один множник лишається без змін. Обидва внески додаємо.',
  'm-int-15':
    'Розділити можна суму. Для добутку спочатку пошукайте внутрішню функцію та її похідну поруч або спробуйте інтегрування частинами.',
  'm-int-8':
    'Під час диференціювання внутрішня функція дала б множник k. У первісній його компенсує ділення на k, де k ≠ 0.',
  'p-dc-2':
    'За сталого опору збільшення напруги вдвічі має подвоїти струм. За сталої напруги подвоєння опору має зменшити струм удвічі.',
};

export function relatedLesson(f: FormulaItem) {
  return courseMap.get(f.topicId)?.lessons.find((lesson) => lesson.references?.includes(f.id));
}

export function memoryHint(f: FormulaItem) {
  if (helpers[f.id]) return helpers[f.id];
  const lesson = relatedLesson(f);
  if (lesson?.memory) return lesson.memory;
  if (f.topicId === 'alg-integ')
    return 'Сховайте формулу й відтворіть її з пам’яті. Для первісної візьміть похідну результату й порівняйте її з початковою функцією.';
  if (f.subject === 'physics')
    return 'Назвіть величини та їхні одиниці. Відновіть формулу з пам’яті й перевірте розмірність обох частин.';
  return 'Прочитайте правило вголос. Закрийте запис, відтворіть його з назви й поясніть кожен знак. Перевірте себе ще раз завтра.';
}

export function tutorContext(f: FormulaItem | undefined, extra: string) {
  const conditions = f && resolveRelation(f).conditions;
  const lesson = f && relatedLesson(f);
  return [
    f && extra === f.title + ' · ' + f.latex ? undefined : extra,
    f && f.title + ' · ' + f.grade + ' клас',
    f?.latex && '$' + f.latex + '$',
    conditions && 'Умови: ' + conditions,
    f?.intuition,
    lesson && 'Пов’язаний урок «' + lesson.title + '». ' + lesson.memory,
    lesson && 'Запитання для самоперевірки — ' + lesson.oral[0],
  ]
    .filter(Boolean)
    .join('\n')
    .trim()
    .slice(0, 3000);
}

export function recommendations(srs: SrsMap, now: number, topic = '') {
  if (topic) {
    const selected = guideFormulas.filter((f) => f.topicId === topic);
    if (selected.length)
      return selected
        .sort((a, b) => getFormulaPriority(srs[b.id], now) - getFormulaPriority(srs[a.id], now))
        .slice(0, 5);
  }
  const seen = guideFormulas.filter((f) => srs[f.id]?.lastReviewedAt);
  seen.sort((a, b) => getFormulaPriority(srs[b.id], now) - getFormulaPriority(srs[a.id], now));
  const fallback = ['m-trig-a9', 'm-ext-4', 'm-der-13', 'm-int-15', 'p-dc-2'].map(
    (id) => CORE_FORMULA_MAP[id],
  );
  return [...new Set([...seen, ...fallback])].filter(Boolean).slice(0, 5);
}

export function searchGuide(query: string) {
  const words = query.toLocaleLowerCase('uk-UA').trim().split(/\s+/);
  return guideFormulas
    .filter((f) => {
      const name = [f.title, f.topicTitle, f.latex].join(' ').toLocaleLowerCase('uk-UA');
      return words.every((word) => name.includes(word));
    })
    .slice(0, 15);
}
