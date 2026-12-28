import { notationMatcher } from '../../../engine/notationSearch';
import type { FormulaItem, Subject, TopicSection } from '../../../types/curriculum';
import { CORE_FORMULAS, CORE_TOPIC_IDS, CORE_TOPICS } from '../../../data/curatedCatalog';
import concepts from '../../../data/formulas/physics-concepts.json';

export type SubjectFilter = 'all' | Subject;
export type GradeFilter = 'all' | number;
export interface Branch {
  branch: string;
  subject: Subject;
  topics: TopicSection[];
}

const byTopic = new Map<string, FormulaItem[]>();
for (const formula of CORE_FORMULAS) {
  const group = byTopic.get(formula.topicId);
  if (group) group.push(formula);
  else byTopic.set(formula.topicId, [formula]);
}

export function topicCards(topicId: string, grade: GradeFilter = 'all') {
  const cards = byTopic.get(topicId) ?? [];
  return grade === 'all' ? cards : cards.filter((f) => f.grade === grade);
}

export function topicConcepts(topicId: string, grade: GradeFilter) {
  return concepts.filter(
    (c) => c.topicId === topicId && (grade === 'all' || c.grades.includes(grade)),
  );
}

export function topicBranches(subject: SubjectFilter, grade: GradeFilter) {
  const result = new Map<string, Branch>();
  for (const topic of CORE_TOPICS) {
    if (subject !== 'all' && topic.subject !== subject) continue;
    if (grade !== 'all' && !topicCards(topic.id, grade).length) continue;
    const group = result.get(topic.branch);
    if (group) group.topics.push(topic);
    else
      result.set(topic.branch, { branch: topic.branch, subject: topic.subject, topics: [topic] });
  }
  return Array.from(result.values());
}

export function selectedCount(selected: ReadonlySet<string>) {
  if (!selected.size) return CORE_FORMULAS.length;
  let total = 0;
  for (const topicId of selected) total += topicCards(topicId).length;
  return total;
}

export function pluralFormulas(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'формул';
  if (last === 1) return 'формула';
  if (last >= 2 && last <= 4) return 'формули';
  return 'формул';
}

export function searchFormulas(
  formulas: FormulaItem[],
  query: string,
  subject: 'all' | Subject,
  grade: number | 'all',
): FormulaItem[] {
  const q = query.trim().toLowerCase();
  const byNotation = notationMatcher(q);
  return formulas.filter((f) => {
    if (subject !== 'all' && f.subject !== subject) return false;
    if (grade !== 'all' && f.grade !== grade) return false;
    return (
      f.title.toLowerCase().includes(q) ||
      f.topicTitle.toLowerCase().includes(q) ||
      f.intuition.toLowerCase().includes(q) ||
      byNotation(f.latex) ||
      f.variables.some(
        (v) => v.name.toLowerCase().includes(q) || v.symbol.toLowerCase().includes(q),
      )
    );
  });
}

export const PRESETS: Array<{ label: string; topicIds: string[] }> = [
  { label: `Повний курс (${CORE_FORMULAS.length})`, topicIds: [] },
  {
    label: 'Уся математика',
    topicIds: CORE_TOPICS.filter((t) => t.subject === 'math').map((t) => t.id),
  },
  {
    label: 'Уся фізика',
    topicIds: CORE_TOPICS.filter((t) => t.subject === 'physics').map((t) => t.id),
  },
  {
    label: 'Уся тригонометрія',
    topicIds: ['alg-trig-base', 'alg-trig-adv'],
  },
  {
    label: 'Похідні та первісні',
    topicIds: ['alg-deriv', 'alg-integ'],
  },
  {
    label: 'Планіметрія + Стереометрія',
    topicIds: ['geo-tri', 'geo-quad', 'geo-circ', 'geo-vec', 'geo-stereo-poly', 'geo-stereo-round'],
  },
  {
    label: 'Алгебра 7–9 кл.',
    topicIds: ['alg-fsu', 'alg-powers', 'alg-quad', 'alg-prog'],
  },
];

export function selectedPreset(selectedSet: ReadonlySet<string>) {
  return PRESETS.findIndex(
    (p) =>
      (p.topicIds.length === 0 && selectedSet.size === CORE_TOPIC_IDS.length) ||
      (p.topicIds.length === selectedSet.size && p.topicIds.every((id) => selectedSet.has(id))),
  );
}
