import type { DuelTopic } from '../../../types/battle';
import { DUEL_TOPIC_META } from './formats';
import type { Accuracy, TopicComparison } from '../../../types/competition';
import { TOPICS } from '../../../data/topics';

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

export function accuracy(sample: Accuracy) {
  return sample.answered > 0 ? Math.round((100 * sample.correct) / sample.answered) : null;
}
