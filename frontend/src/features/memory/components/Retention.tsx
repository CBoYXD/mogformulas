import { useEffect, useState } from 'react';
import { CalendarClock, Brain } from 'lucide-react';
import type { MemoryReport, Retention as Rate } from '../engine/report';
import type { PracticeLink } from '../types';
import { when } from './Passport';

function RetentionRate({ title, data }: { title: string; data: Rate }) {
  return (
    <article className="mem-pane">
      <h2>{title}</h2>
      <div className="mem-score">
        <strong>{data.remembered}</strong>
        <span>із {data.tested} перевірених</span>
      </div>
      <progress max={data.tested || 1} value={data.remembered} aria-label={title} />
      <p className="mem-caption">Формул, які вдалося скласти без підказок.</p>
    </article>
  );
}

export function Retention({
  report,
  onPractice,
}: {
  report: MemoryReport;
  onPractice: PracticeLink;
}) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const next = report.tests.find((item) => item.due > now);
    if (!next) return;
    const timer = window.setTimeout(
      () => tick(Date.now()),
      Math.max(0, Math.min(86400000, next.due - Date.now())),
    );
    return () => window.clearTimeout(timer);
  }, [report.tests, now]);
  const ready = report.tests.filter((item) => item.due <= now).length;
  return (
    <div className="mem-column">
      <div className="mem-rate-grid">
        <RetentionRate title="Через тиждень" data={report.week} />
        <RetentionRate title="Через місяць" data={report.month} />
      </div>
      <section className="mem-pane">
        <h2>
          <CalendarClock size={20} />
          Час перевірити · {ready}
        </h2>
        <p className="mem-caption">
          Складіть формулу без підказок у «Конструкторі». Перша перевірка стане доступною за 7 днів,
          друга — за 30 днів від початку й щонайменше за 7 днів після першої. Враховується остання
          перевірка кожної формули. Після помилки або підказки відлік почнеться з наступної
          самостійної збірки. Здобутий рівень залишиться.
        </p>
        {report.tests.map(({ card, kind, due }) => (
          <div className="mem-test" key={card.id}>
            <div>
              <b>{card.title}</b>
              <p className="mem-caption">
                {kind === 'week' ? 'Тиждень' : 'Місяць'} · {when(due)}
              </p>
            </div>
            <button
              type="button"
              disabled={due > now}
              className="ui-btn ui-btn-secondary"
              onClick={() => onPractice('builder', card.id)}
            >
              {due <= now ? 'Перевірити себе' : 'Заплановано'}
            </button>
          </div>
        ))}
        {!report.tests.length && (
          <div className="mem-test">
            <span>Немає запланованих перевірок</span>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={() => onPractice('builder', '')}
            >
              <Brain size={17} />
              До конструктора
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
