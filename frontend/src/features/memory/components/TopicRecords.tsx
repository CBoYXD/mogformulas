import { Trophy } from 'lucide-react';
import { TOPIC_MAP } from '../../../data/topics';
import { modes } from '../../practice/modes';
import { isPracticeMode } from '../../practice/types';
import type { TopicScore } from '../engine/report';
import type { PracticeLink } from '../types';

const format = (ms: number) =>
  (ms / 1000).toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + ' с';

export function TopicRecords({
  groups,
  onPractice,
}: {
  groups: TopicScore[];
  onPractice: PracticeLink;
}) {
  const ordered = groups
    .slice()
    .sort((a, b) => b.records.length - a.records.length || b.explored - a.explored);
  return (
    <section className="mem-column">
      <p className="mem-caption">
        Перемагає найбільша кількість правильних відповідей за завершену спробу. За рівного
        результату враховуємо точність, потім час.
      </p>
      <div className="mem-records">
        {ordered.map(
          ({ id, attempts, correct, explored, cards, bestStreak, fastestMs, records, perfect }) => (
            <article key={id} className="mem-pane">
              <div className="mem-top">
                <span className="ui-label">
                  {TOPIC_MAP[id].subject === 'math' ? 'Математика' : 'Фізика'}
                </span>
                {perfect && (
                  <span className="mem-tier text-mark">
                    <Trophy size={15} />
                    Бездоганно
                  </span>
                )}
              </div>
              <h2>{TOPIC_MAP[id].title}</h2>
              <p className="mem-caption">
                Охоплено {explored} з {cards.length} · Точність{' '}
                {attempts ? Math.round((correct * 100) / attempts) + '%' : '—'}
              </p>
              <dl>
                <div>
                  <dt>Найшвидша відповідь</dt>
                  <dd>{fastestMs ? format(fastestMs) : '—'}</dd>
                </div>
                <div>
                  <dt>Серія на одній формулі</dt>
                  <dd>{bestStreak || '—'}</dd>
                </div>
                {records.map((record) => (
                  <div key={record.mode}>
                    <dt>{isPracticeMode(record.mode) ? modes[record.mode].title : record.mode}</dt>
                    <dd>
                      {record.correct}/{record.total} · {format(record.durationMs)}
                    </dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => onPractice('marathon', id)}
              >
                Марафон · {cards.length}
              </button>
            </article>
          ),
        )}
      </div>
    </section>
  );
}
