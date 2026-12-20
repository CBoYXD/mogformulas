import type { DuelTopic } from '../../../types/battle';
import { DUEL_TOPIC_META } from './formats';
import type { Accuracy, League, TopicComparison } from '../../../types/competition';
import { TOPICS } from '../../../data/topics';

export const leagues: Record<League, { title: string; minimum: number; color: string }> = {
  bronze: { title: 'Бронза', minimum: 0, color: '#c68357' },
  silver: { title: 'Срібло', minimum: 1000, color: '#a7bad4' },
  gold: { title: 'Золото', minimum: 1100, color: '#efb944' },
  diamond: { title: 'Діамант', minimum: 1250, color: '#4ecdda' },
  grandmaster: { title: 'Гросмейстер', minimum: 1450, color: '#ad8aff' },
};

export function topicName(id: string | null) {
  if (id && Object.hasOwn(DUEL_TOPIC_META, id)) return DUEL_TOPIC_META[id as DuelTopic].shortLabel;
  return TOPICS.find((topic) => topic.id === id)?.title ?? DUEL_TOPIC_META.all.shortLabel;
}

const subjects = ['trigonometry', 'geometry', 'physics', 'algebra', 'integrals'];
/** The API omits topics with no attempts. Keep real 0% distinct from an empty history. */
export function comparedSubjects(samples: TopicComparison[]): TopicComparison[] {
  const byTopic = new Map(samples.map((item) => [item.topic, item]));
  const keys = new Set([...subjects, ...byTopic.keys()]);
  return Array.from(
    keys,
    (topic) =>
      byTopic.get(topic) ?? {
        topic,
        mine: { answered: 0, correct: 0 },
        theirs: { answered: 0, correct: 0 },
      },
  );
}

const kyiv = new Intl.DateTimeFormat('uk-UA', {
  timeZone: 'Europe/Kyiv',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
export const playedAt = (value: string) => kyiv.format(new Date(value));
export function seasonTitle(id: string) {
  const date = new Date(id + '-01T12:00:00Z');
  const label = new Intl.DateTimeFormat('uk-UA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Kyiv',
  }).format(date);
  return label[0].toUpperCase() + label.slice(1);
}

export function accuracy(sample: Accuracy) {
  return sample.answered > 0 ? Math.round((100 * sample.correct) / sample.answered) : null;
}
