import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { activity } from '../../engine/progress/plan';

export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const value = Math.min(goal, done);
  const ticks = Math.max(goal, 1);
  return (
    <div
      className="goal-ring"
      role="progressbar"
      aria-label="Виконано за день"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={goal}
    >
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="34" stroke="var(--ui-hair)" />
        {Array.from({ length: ticks }, (_, i) => (
          <circle
            key={i}
            cx="50"
            cy="50"
            r="43"
            pathLength={ticks}
            stroke={i < value ? 'var(--ui-brand)' : 'var(--ui-line)'}
            strokeWidth="8"
            strokeDasharray={`0.86 ${ticks - 0.86}`}
            transform={`rotate(${-90 + (360 * (i + 0.07)) / ticks} 50 50)`}
          />
        ))}
      </svg>
      <div>
        <strong>{value}</strong>
        <span> / {goal}</span>
      </div>
    </div>
  );
}

type Days = ReturnType<typeof activity>;
function date(at: number) {
  return new Date(at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}
export function WeekChart({ week }: { week: Days }) {
  const [selection, setSelection] = useState<number>();
  const today = week[week.length - 1];
  const day = week.find((d) => d.at === selection) ?? today;
  const highest = Math.max(...week.map((d) => d.total), 1);
  const empty = week.every((d) => d.total === 0);
  return (
    <section className="ui-panel progress-week">
      <header>
        <h2>Відповіді за тиждень</h2>
        <span>
          <CalendarDays size={15} />
          {day === today ? 'Сьогодні' : date(day.at)}
        </span>
      </header>
      <div className="review-bars" role="group" aria-label="Відповіді за днями">
        {week.map((d) => (
          <button
            type="button"
            key={d.at}
            aria-pressed={d === day}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setSelection(d.at);
            }}
            onFocus={() => setSelection(d.at)}
            onClick={() => setSelection(d.at)}
          >
            <span className="review-count">{d.total || '–'}</span>
            <span
              className="review-bar"
              style={{ height: d.total ? `calc((100% - 3.65rem) * ${d.total / highest})` : '3px' }}
              data-empty={!d.total}
            >
              {!!d.total && <i style={{ height: (100 * d.correct) / d.total + '%' }} />}
            </span>
            <span>{new Date(d.at).toLocaleDateString('uk-UA', { weekday: 'short' })}</span>
            <span className="sr-only">
              {date(d.at)} · Правильно {d.correct} з {d.total}
            </span>
          </button>
        ))}
        {empty && <p>Тут з’являться результати занять</p>}
      </div>
      <div className="review-legend">
        <span>
          Правильно <strong>{day.correct}</strong>
        </span>
        <span>
          Помилки <strong>{day.total - day.correct}</strong>
        </span>
      </div>
    </section>
  );
}
