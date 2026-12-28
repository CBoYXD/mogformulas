import { RefreshCw } from 'lucide-react';
import type { MinuteBoard } from '../types';

interface Props {
  board: MinuteBoard | null;
  uid?: string | null;
  unavailable: boolean;
  reloadBoard: () => void;
}
export function DayBoard({ board, uid, unavailable, reloadBoard }: Props) {
  return (
    <section>
      <div className="flex justify-between items-center gap-3 mb-3">
        <h2 className="ui-heading text-lg">
          Лідери дня {board && '· ' + board.day.split('-').reverse().join('.')}
        </h2>
        <button
          type="button"
          className="ui-icon-btn"
          aria-label="Оновити рейтинг"
          onClick={() => void reloadBoard()}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {unavailable ? (
        <p role="alert">Не вдалося завантажити рейтинг.</p>
      ) : !board ? (
        <p role="status">Завантаження…</p>
      ) : board.entries.length === 0 ? (
        <p className="ui-panel p-5 text-sm text-ink-2">
          Сьогодні ще немає завершених спроб з відповідями.
        </p>
      ) : (
        <ol className="ui-panel divide-y divide-hair overflow-hidden">
          {board.entries.map((row, i) => (
            <li
              className={
                'flex items-center gap-4 px-5 py-3.5 text-sm ' +
                (uid === row.uid
                  ? 'bg-[color-mix(in_srgb,var(--ui-brand)_22%,var(--ui-sheet))]'
                  : '')
              }
              key={row.uid}
            >
              <span className="w-6 text-ink-2 tabular-nums">{i + 1}</span>
              <strong className="flex-1 font-semibold break-all">
                {row.callsign}
                {uid === row.uid ? ' (ви)' : ''}
              </strong>
              <span className="tabular-nums">
                {row.score} з {row.answered}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
