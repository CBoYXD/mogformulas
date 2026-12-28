import { Clock3, Timer, ArrowLeft } from 'lucide-react';
import type { RecordReview } from '../engine/progress/review';
import { useKyivDay } from '../hooks/useKyivDay';
import { DayBoard } from '../features/minute/components/DayBoard';
import { Mistakes } from '../features/minute/components/Mistakes';
import { Prompt } from '../features/minute/components/Prompt';
import { useMinuteAttempt } from '../features/minute/hooks/useMinuteAttempt';
import { useMinuteBoard } from '../features/minute/hooks/useMinuteBoard';

interface Props {
  uid?: string | null;
  onSignIn: () => void;
  onClose: () => void;
  onAsk?: (question: string, formulaId?: string, context?: string) => void;
  blocked: boolean;
  onRecord: RecordReview;
  onReview: (ids: string[]) => void;
  onCourse: (topic: string, id: string) => void;
}
export function RankedMinute(props: Props) {
  const day = useKyivDay();
  return <Contest key={day + '/' + (props.uid ?? 'guest')} {...props} />;
}

function Contest({
  uid,
  onSignIn,
  onClose,
  onAsk,
  blocked,
  onReview,
  onCourse,
  onRecord,
}: Props) {
  const leaders = useMinuteBoard();
  const { state, error, busy, left, pick, start, refresh } = useMinuteAttempt(
    uid,
    leaders.reloadBoard,
    onRecord,
  );
  return (
    <main className="ui-sheet space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-hair pb-5">
        <div>
          <button type="button" className="ui-link mb-3 text-sm font-medium" onClick={onClose}>
            <ArrowLeft size={16} />
            Рейтинг дуелей
          </button>
          <h1 className="ui-title ui-page-title">Рейтингова хвилина</h1>
        </div>
        {state?.prompt && (
          <strong className="flex items-center gap-2 text-[1.375rem] font-semibold text-ink tabular-nums" role="timer">
            <Clock3 size={18} className="text-ink-2" />
            {Math.ceil(left / 1000)} с
          </strong>
        )}
      </header>
      {error && (
        <p className="ui-alert p-4" role="alert">
          {error}{' '}
          <button type="button" className="ui-link" disabled={busy} onClick={refresh}>
            Оновити спробу
          </button>
        </p>
      )}
      {state?.prompt ? (
        <Prompt state={state} left={left} busy={busy} pick={pick} />
      ) : state ? (
        <Mistakes state={state} onReview={onReview} onCourse={onCourse} onAsk={onAsk} />
      ) : (
        <section className="ui-panel space-y-4 p-5">
          <p className="max-w-[70ch] leading-relaxed text-pretty">
            60 секунд на задачі з математики та фізики. У всіх однакові запитання. Кожна правильна
            відповідь дає один бал. За рівного рахунку вище місце посідає той, хто зробив менше
            помилок.
          </p>
          <p className="text-sm text-ink-2">
            Одна спроба на день. Результати окремі від ELO дуелей. Потрібне підключення до мережі.
          </p>
          {blocked ? (
            <p>Спершу завершіть дуель або вийдіть із черги.</p>
          ) : (
            <button
              type="button"
              className="ui-btn ui-btn-gold"
              disabled={busy}
              onClick={() => (uid ? start() : onSignIn())}
            >
              <Timer size={18} />
              {uid ? 'Почати · 60 с' : 'Увійти для участі'}
            </button>
          )}
        </section>
      )}
      {!state?.prompt && <DayBoard uid={uid} {...leaders} />}
    </main>
  );
}
