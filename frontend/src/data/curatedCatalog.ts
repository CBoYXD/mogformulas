import type { FormulaItem, TopicSection } from '../types/curriculum';
import { ALL_FORMULAS } from './formulas';
import { TOPICS, TOPIC_MAP } from './topics';

/**
 * Topics consisting purely of trivial definitions, coordinate notation conventions,
 * or elementary school mechanics that add noise instead of usable exam formulas.
 */
export const EXCLUDED_TOPIC_IDS = new Set<string>([
  'geo-transf',
  'alg-num',
  'alg-linear',
  'alg-rat',
  'alg-func',
  'alg-fn10',
  'geo-angles',
  'geo-space',
]);

const JUNK_FORMULA_IDS = new Set<string>([
  // Verbal triangle congruence/similarity/isosceles statements dressed as formulas
  'm-tri-18',
  'm-tri-19',
  'm-tri-20',
  'm-tri-21',
  'm-tri-22',
  'm-tri-23',
  'm-tri-24',
  'm-tri-25',
  // Degenerate quadratic/line definition cases
  'm-quad-11',
  'm-quad-12',
  'm-quad-13',
  'm-quad-14',
  'm-quad-15',
  'm-quad-17',
  'm-quad-19',
  'm-quad-20',
  // Trivial exponent / piecewise modulus definitions
  'm-pow-14',
  'm-pow-15',
  'm-pow-17',
  'm-pow-18',
]);

/** Returns true when a formula card is filler, notation trivia, or an individual table lookup. */
export function isJunkFormula(f: Pick<FormulaItem, 'id' | 'topicId'>): boolean {
  if (EXCLUDED_TOPIC_IDS.has(f.topicId)) return true;
  if (JUNK_FORMULA_IDS.has(f.id)) return true;
  // Individual trig table values (sin 30°, cos 135°, ...) belong in tasks, not formula clutter
  if (f.id.startsWith('m-trig-t')) return true;
  // 15 SI prefix conversion cards (1 km = 10^3 m, 1 fs = 10^-15 s, ...)
  if (f.topicId === 'phy-measure' && f.id.startsWith('p-meas-')) {
    const num = Number(f.id.slice('p-meas-'.length));
    if (Number.isFinite(num) && num >= 4) return true;
  }
  return false;
}

/** Removes leaked internal card IDs (e.g. `див. m-quad-8`, `(m-quad-20)`) from student-facing explanations. */
export function cleanIntuition(text: string): string {
  return text
    .replace(/\s*\([mp]-[a-z0-9-]+\)/gi, '')
    .replace(/,?\s*див\.\s*[mp]-[a-z0-9-]+/gi, '')
    .replace(/Разом з\s+[mp]-[a-z0-9-]+\s+це\s+/gi, 'Це ')
    .replace(/Частинний випадок\s+[mp]-[a-z0-9-]+\s+/gi, 'Частинний випадок формули ')
    .replace(/Аналогічно\s+[mp]-[a-z0-9-]+:\s*/gi, '')
    .replace(/\b[mp]-[a-z]+-\d+\b/gi, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// Legacy table entries are tagged as geometry in the source ledger. All learning
// surfaces use the same subject, topic and title without rewriting that ledger.
export const STUDY_CARDS: FormulaItem[] = ALL_FORMULAS.map((f) => {
  const topicId = f.id.startsWith('m-trig-t') ? 'alg-trig-base' : f.topicId;
  const topic = TOPIC_MAP[topicId];
  return {
    ...f,
    topicId,
    branch: topic.branch,
    topicTitle: topic.title,
    intuition: cleanIntuition(f.intuition),
  };
});

export const STUDY_CARD_MAP: Record<string, FormulaItem> = Object.fromEntries(
  STUDY_CARDS.map((f) => [f.id, f]),
);

export const CORE_FORMULAS = STUDY_CARDS.filter((f) => !isJunkFormula(f));

export const CORE_FORMULA_MAP: Record<string, FormulaItem> = Object.fromEntries(
  CORE_FORMULAS.map((f) => [f.id, f]),
);

const CORE_TOPIC_SET = new Set(CORE_FORMULAS.map((f) => f.topicId));

export const CORE_TOPICS: TopicSection[] = TOPICS.filter((t) => CORE_TOPIC_SET.has(t.id));

export const CORE_TOPIC_IDS: string[] = CORE_TOPICS.map((t) => t.id);

export const CORE_TOPIC_MAP: Record<string, TopicSection> = Object.fromEntries(
  CORE_TOPICS.map((t) => [t.id, t]),
);

export function getCoreFormulasByTopics(topicIds: string[]): FormulaItem[] {
  if (!topicIds.length) return CORE_FORMULAS;
  const set = new Set(topicIds);
  return CORE_FORMULAS.filter((f) => set.has(f.topicId));
}

// The atlas and topic marathons cover the full book, including reference-only entries.
// The classic quiz keeps its separate, curated pool.
const studyGroups = new Map<string, FormulaItem[]>();
for (const card of STUDY_CARDS) {
  const group = studyGroups.get(card.topicId) ?? [];
  group.push(card);
  studyGroups.set(card.topicId, group);
}

export function studyCardsByTopic(topicId: string): readonly FormulaItem[] {
  return studyGroups.get(topicId) ?? [];
}

export function getStudyCard(id?: string): FormulaItem | undefined {
  return id && Object.hasOwn(STUDY_CARD_MAP, id) ? STUDY_CARD_MAP[id] : undefined;
}
