import React, { useCallback, useEffect, useState } from 'react';
import { Timer, LogIn, RefreshCw, UserCheck } from 'lucide-react';
import type { OnlineLeaderboardEntry, PlayerProfile } from '../types/curriculum';
import { fetchOnlineLeaderboard } from '../services/api';
import { ratingTier } from './battle/battlePresenter';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onSignIn: () => void;
  onMinute: () => void;
}

interface RatingRow {
  uid: string;
  callsign: string;
  isCurrentUser?: boolean;
  values: Array<string | number>;
}

const COLUMNS = ['Ліга', 'Матчів / Перемог', 'Очки дуелей', 'Рейтинг'];
const PODIUM_DOT_COLORS = ['#e5a93c', '#d4d4d8', '#b45309'];

function toOnlineRow(entry: OnlineLeaderboardEntry): RatingRow {
  return {
    uid: entry.uid,
    callsign: entry.callsign,
    isCurrentUser: entry.isCurrentUser,
    values: [
      ratingTier(entry.ratingPoints).name,
      `${entry.matchesPlayed} / ${entry.wins}`,
      entry.totalOnlineScore.toLocaleString('uk-UA'),
      entry.ratingPoints.toLocaleString('uk-UA'),
    ],
  };
}

const Place: React.FC<{ place: number }> = ({ place }) => {
  const dotColor = PODIUM_DOT_COLORS[place - 1];
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 tabular-nums">
      <span>{String(place).padStart(2, '0')}</span>
      {dotColor && (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
      )}
    </span>
  );
};

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  onSignIn,
  onMinute,
}) => {
  const [onlineRows, setOnlineRows] = useState<OnlineLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRatings = useCallback(async () => {
    try {
      const rows = await fetchOnlineLeaderboard();
      setErrorMsg(null);
      setOnlineRows(rows);
    } catch {
      setErrorMsg('Не вдалося завантажити рейтинг дуелей. Спробуйте оновити сторінку.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const start = window.setTimeout(() => void loadRatings(), 0);
    return () => window.clearTimeout(start);
  }, [loadRatings]);

  const rows = onlineRows.map((row) =>
    toOnlineRow({ ...row, isCurrentUser: row.uid === profile.uid }),
  );
  const emptyText = loading
    ? 'Завантаження рейтингу дуелей...'
    : 'Рейтинг дуелей поки порожній. Зіграйте першу дуель 1 на 1, щоб очолити лігу!';

  return (
    <main className="ui-sheet space-y-6">
      <div className="flex flex-col gap-4 border-b border-hair pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ui-label">Спільний Elo для Бліцу, Стандарту та Битви</span>
          <h1 className="ui-title ui-page-title mt-1.5">Рейтинг дуелей</h1>
          <p className="ui-intro mt-1.5">
            Таблиця гравців за результатами онлайн-дуелей 1 на 1.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {!profile.isAuthenticated && (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-secondary">
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              Увійти, щоб змагатися
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              void loadRatings();
            }}
            className="ui-btn ui-btn-secondary"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Оновити
          </button>
        </div>
      </div>

      <button
        type="button"
        className="ui-panel flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:border-mark"
        onClick={onMinute}
      >
        <span className="flex items-center gap-2 font-semibold">
          <Timer size={18} className="text-mark" />
          Рейтингова хвилина
        </span>
        <span className="text-sm text-ink-2">60 секунд · Окрема таблиця щодня</span>
        <span className="text-sm font-semibold text-mark">Перейти →</span>
      </button>
      {errorMsg && (
        <div role="alert" className="ui-alert p-4 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {(!errorMsg || rows.length > 0) && (
        <section className="overflow-hidden rounded-[var(--ui-radius-lg)] border border-hair bg-sheet">
          {rows.length === 0 ? (
            <p role="status" className="px-4 py-14 text-center text-sm text-ink-2">
              {emptyText}
            </p>
          ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="ui-label border-b border-hair bg-well">
                <tr>
                  <th scope="col" className="w-18 px-5 py-3">
                    #
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Гравець
                  </th>
                  {COLUMNS.map((column, i) => (
                    <th
                      key={column}
                      scope="col"
                      className={`px-4 py-3 ${i === 0 ? '' : 'text-right'}`}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr
                    key={row.uid}
                    className={`border-b border-hair transition-colors last:border-b-0 hover:bg-sheet-2/60 ${
                      row.isCurrentUser ? 'ui-me' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <Place place={idx + 1} />
                    </td>
                    <th scope="row" className="px-4 py-3.5 font-semibold text-ink">
                      <span className="flex items-center gap-2">
                        <span className="[overflow-wrap:anywhere]">{row.callsign}</span>
                        {row.isCurrentUser && <span className="ui-tag ui-tag-solid">Ви</span>}
                      </span>
                    </th>
                    {row.values.map((value, i) => (
                      <td
                        key={COLUMNS[i]}
                        className={`px-4 py-3.5 tabular-nums ${
                          i === 0 ? 'font-medium text-ink-2' : 'text-right'
                        } ${
                          i === row.values.length - 1
                            ? 'text-base font-semibold text-mark'
                            : 'text-sm'
                        }`}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile stacked cards */}
            <ol className="md:hidden">
              {rows.map((row, idx) => (
                <li
                  key={row.uid}
                  className={`border-b border-hair px-4 py-3 last:border-b-0 ${row.isCurrentUser ? 'ui-me' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 shrink-0">
                      <Place place={idx + 1} />
                    </span>
                    <span className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere]">
                      {row.callsign}
                    </span>
                    {row.isCurrentUser && <span className="ui-tag ui-tag-solid">Ви</span>}
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 pl-13">
                    {row.values.map((value, i) => (
                      <div key={COLUMNS[i]}>
                        <dt className="ui-label">{COLUMNS[i]}</dt>
                        <dd className="text-sm font-semibold tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
          </>
        )}
        </section>
      )}

      {profile.isAuthenticated && (
        <div className="flex items-center gap-2 text-xs text-ink-3">
          <UserCheck className="h-3.5 w-3.5 shrink-0 text-good" aria-hidden="true" />
          <span>
            Ви увійшли як <strong className="font-medium text-ink-2">{profile.callsign}</strong>.
            Кожна завершена дуель автоматично оновлює ваш позиційний рейтинг.
          </span>
        </div>
      )}
    </main>
  );
};
