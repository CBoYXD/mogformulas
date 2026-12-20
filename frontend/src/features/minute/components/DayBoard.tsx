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
        <h2 className="ui-heading text-xl">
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
        <p className="ui-notice p-5 text-ink-2">
          Сьогодні ще немає завершених спроб з відповідями.
        </p>
      ) : (
        <ol className="ui-panel divide-y divide-hair">
          {board.entries.map((row, i) => (
            <li
              className={'flex gap-4 p-4 items-center ' + (uid === row.uid ? 'text-mark' : '')}
              key={row.uid}
            >
              <span className="text-ink-2">{i + 1}</span>
              <strong className="flex-1 break-all">
                {row.callsign}
                {uid === row.uid ? ' (ви)' : ''}
              </strong>
              <span>
                {row.score} з {row.answered}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
