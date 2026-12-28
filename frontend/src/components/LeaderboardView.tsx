import React, { useCallback, useEffect, useState } from 'react';
import { Swords, Timer, LogIn, RefreshCw, UserCheck } from 'lucide-react';
import type { OnlineLeaderboardEntry, PlayerProfile } from '../types/curriculum';
import { fetchOnlineLeaderboard } from '../services/api';
import { CompetitionBanner } from '../features/competition/components/CompetitionBanner';
import { ratingTier } from './battle/battlePresenter';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onSignIn: () => void;
  onMinute: () => void;
  onDuel: () => void;
}

interface RatingRow {
  uid: string;
  callsign: string;
  isCurrentUser?: boolean;
  values: Array<string | number>;
}

const COLUMNS = ['Ліга', 'Матчів / Перемог', 'Очки дуелей', 'Рейтинг'];
const PODIUM_DOT_COLORS = [
  'var(--ui-brand)',
  'var(--ui-ink-3)',
  'color-mix(in srgb, var(--ui-brand) 45%, var(--ui-bad))',
];
/** The player's own row: a soft tint without a side bar. */
const OWN_ROW =
  'bg-[color-mix(in_srgb,var(--ui-brand)_22%,var(--ui-sheet))] shadow-none hover:bg-[color-mix(in_srgb,var(--ui-brand)_28%,var(--ui-sheet))]';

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
          className="h-2 w-2 shrink-0 rounded-full"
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
  onDuel,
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
  return (
    <main className="ui-sheet space-y-6">
      <div className="flex flex-col gap-4 border-b border-hair pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ui-label">Спільний Elo для Бліцу, Стандарту та Битви</span>
          <h1 className="ui-title ui-page-title mt-1.5">Рейтинг дуелей</h1>
          <p className="ui-intro mt-1.5">Таблиця гравців за результатами онлайн-дуелей 1 на 1.</p>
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
              className={`h-4 w-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="max-[440px]:sr-only">Оновити</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        className="ui-panel flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-4 text-left sm:px-5 transition hover:bg-sheet-2"
        onClick={onMinute}
      >
        <span className="flex w-full items-center gap-2 font-semibold sm:w-auto">
          <Timer size={21} className="text-mark" />
          Рейтингова хвилина
        </span>
        <span className="flex-1 text-sm text-ink-2">60 секунд · Окрема таблиця щодня</span>
        <span className="text-sm font-semibold text-mark">Перейти →</span>
      </button>
      {errorMsg && (
        <div role="alert" className="ui-alert p-4 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {(!errorMsg || rows.length > 0) && (
        <section className="overflow-hidden rounded-[var(--ui-radius-lg)] bg-sheet">
          {rows.length === 0 ? (
            <CompetitionBanner kind="rank">
              <div role="status">
                {loading ? (
                  <p>Завантаження рейтингу дуелей…</p>
                ) : (
                  <>
                    <h2>Рейтинг дуелей поки порожній</h2>
                    <p>Зіграйте першу рейтингову дуель 1 на 1, щоб потрапити до таблиці гравців.</p>
                  </>
                )}
              </div>
              {!loading && (
                <div className="cp-banner-actions">
                  <button type="button" onClick={onDuel} className="ui-btn ui-btn-gold">
                    <Swords size={17} />
                    До рейтингової гри
                  </button>
                </div>
              )}
            </CompetitionBanner>
          ) : (
            <>
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="ui-label border-b border-hair">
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
                        row.isCurrentUser ? 'ui-me ' + OWN_ROW : ''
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
                              ? 'text-base font-semibold text-ink'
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
                    className={`border-b border-hair px-4 py-3 last:border-b-0 ${row.isCurrentUser ? 'ui-me ' + OWN_ROW : ''}`}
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
        <div className="flex items-start gap-2 text-sm text-ink-2">
          <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden="true" />
          <span>
            Ви увійшли як <strong className="font-semibold text-ink">{profile.callsign}</strong>.
            Кожна завершена дуель автоматично оновлює ваш позиційний рейтинг.
          </span>
        </div>
      )}
    </main>
  );
};
