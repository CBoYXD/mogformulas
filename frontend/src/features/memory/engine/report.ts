import { notationMatcher } from '../../../engine/notationSearch';
import { STUDY_CARDS, studyCardsByTopic } from '../../../data/curatedCatalog';
import { TOPICS } from '../../../data/topics';
import type { FormulaItem, SrsMap, SrsRecord } from '../../../types/curriculum';
import { checkpoint, stageOf, STAGES, topicRecords, type Stage, type TopicResult } from './mastery';

export const STAGE_GUIDES = [
  'Виберіть першу правильну відповідь.',
  'Відновіть пропущений фрагмент у «Що зникло?».',
  'Складіть формулу цілком у «Конструкторі» без підказок.',
  'Повторіть у «Конструкторі» щонайменше через 7 днів після першої самостійної збірки.',
  'Повторіть без підказок через 30 днів від початку й не раніше ніж за 7 днів після тижневої перевірки.',
  'Ви двічі підтвердили, що пам’ятаєте формулу з часом.',
] as const;

export interface RecallTest {
  card: FormulaItem;
  kind: 'week' | 'month';
  due: number;
}
export interface Retention {
  remembered: number;
  tested: number;
}
export interface TopicScore {
  id: string;
  cards: readonly FormulaItem[];
  correct: number;
  attempts: number;
  explored: number;
  bestStreak: number;
  fastestMs?: number;
  records: TopicResult[];
  perfect: boolean;
}

export const studyTopics = TOPICS.filter((topic) => studyCardsByTopic(topic.id).length);
export const attempts = (row?: SrsRecord) => (row?.correctCount ?? 0) + (row?.wrongCount ?? 0);

export function averageTime(row?: SrsRecord) {
  return row?.memory?.timed ? row.memory.totalMs / row.memory.timed : undefined;
}

export function countsByStage(srs: SrsMap) {
  const counts = STAGES.map(() => 0);
  for (const card of STUDY_CARDS) counts[stageOf(srs[card.id])]++;
  return counts;
}

function count(counter: Retention, outcome?: boolean) {
  if (outcome === undefined) return;
  counter.tested++;
  if (outcome) counter.remembered++;
}

function perfectMarathon(record: TopicResult) {
  const size = studyCardsByTopic(record.topicId).length;
  return size > 0 && record.mode === 'marathon' && record.correct === size && record.total === size;
}

export function hasLaurel(srs: SrsMap) {
  return topicRecords(srs).some(perfectMarathon);
}

export function memoryReport(srs: SrsMap) {
  const week: Retention = { remembered: 0, tested: 0 };
  const month: Retention = { remembered: 0, tested: 0 };
  const tests: RecallTest[] = [];
  const records = topicRecords(srs);
  const groups = studyTopics.map(({ id }): TopicScore => {
    const cards = studyCardsByTopic(id);
    const best = records.filter((r) => r.topicId === id);
    const topic: TopicScore = {
      id,
      cards,
      attempts: 0,
      correct: 0,
      explored: 0,
      bestStreak: 0,
      records: best,
      perfect: best.some(perfectMarathon),
    };
    for (const card of cards) {
      const record = srs[card.id];
      if (!record) continue;
      topic.correct += record.correctCount;
      topic.attempts += attempts(record);
      if (attempts(record)) topic.explored++;
      const details = record.memory;
      if (!details) continue;
      topic.bestStreak = Math.max(topic.bestStreak, details.bestStreak);
      if (details.fastestMs)
        topic.fastestMs = Math.min(topic.fastestMs ?? Infinity, details.fastestMs);
      count(week, details.weekTest);
      count(month, details.monthTest);
      const next = checkpoint(details);
      if (next) tests.push({ card, ...next });
    }
    return topic;
  });
  tests.sort((a, b) => a.due - b.due);
  return { week, month, tests, groups, counts: countsByStage(srs) };
}

export type MemoryReport = ReturnType<typeof memoryReport>;

export function filterMap(
  groups: TopicScore[],
  srs: SrsMap,
  topicId: string,
  stage: Stage | undefined,
  query: string,
) {
  const search = query.toLocaleLowerCase('uk').trim().replaceAll(/\s/g, '');
  const byNotation = notationMatcher(query);
  return groups
    .filter((group) => !topicId || group.id === topicId)
    .map(({ id, cards }) => ({
      id,
      cards: cards.filter(
        (card) =>
          (stage === undefined || stageOf(srs[card.id]) === stage) &&
          (!search ||
            (card.title + ' ' + card.latex)
              .toLocaleLowerCase('uk')
              .replaceAll(/\s/g, '')
              .includes(search) ||
            byNotation(card.latex)),
      ),
    }))
    .filter((group) => group.cards.length);
}
