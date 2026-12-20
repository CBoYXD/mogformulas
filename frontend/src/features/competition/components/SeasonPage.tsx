import { useCallback, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react';
import type { League, Season, Standing } from '../../../types/competition';
import { useCompetition } from '../hooks/useCompetition';
import { leagues, seasonTitle } from '../engine/results';
import { useCompetitionData } from '../hooks/useCompetitionData';
import { ReadPanel } from './Feedback';

function Medal({ league }: { league: League }) {
  const item = leagues[league];
  return (
    <svg
      width="36"
      height="40"
      className="cp-medal"
      viewBox="0 0 44 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M22 2 41 10V26Q39 37 22 46Q5 37 3 26V10Z"
        stroke={item.color}
        strokeWidth="1.6"
        fill={item.color}
        fillOpacity=".1"
      />
      <path d="M22 7 36 13V24Q35 33 22 40Q9 33 8 24V13Z" fill={item.color} fillOpacity=".25" />
      {league === 'grandmaster' ? (
        <path d="m12 19 6 4 4-9 4 9 6-4-2 12H14Z" fill={item.color} />
      ) : league === 'diamond' ? (
        <path
          d="m12 20 5-6h10l5 6-10 12Z M12 20h20M22 32l-5-12 5-6 5 6Z"
          stroke={item.color}
          strokeWidth="1.6"
        />
      ) : (
        Array.from(
          { length: league === 'bronze' ? 1 : league === 'silver' ? 2 : 3 },
          (_, index) => (
            <path
              key={index}
              d="m13 28 9-5 9 5"
              strokeWidth="2.7"
              stroke={item.color}
              strokeLinejoin="round"
              transform={'translate(0 ' + -index * 5 + ')'}
            />
          ),
        )
      )}
    </svg>
  );
}

function StandingRow({ row }: { row: Standing }) {
  return (
    <li data-current={row.isYou} className="cp-standing">
      <span className="cp-place">{row.place}</span>
      <Medal league={row.league} />
      <span className="cp-name">
        <strong>
          {row.callsign}
          {row.isYou && ' · ви'}
        </strong>
        <small>{leagues[row.league].title}</small>
      </span>
      <span
        className="cp-record"
        aria-label={'Перемог ' + row.wins + ', нічиїх ' + row.draws + ', поразок ' + row.losses}
      >
        {row.wins} / {row.draws} / {row.losses}
      </span>
      <strong>{row.points}</strong>
    </li>
  );
}

function Standings({ data, choose }: { data: Season; choose: (month?: string) => void }) {
  return (
    <div className="cp-stack">
      <div className="cp-row">
        <div className="cp-row">
          <button
            type="button"
            className="ui-icon-btn"
            aria-label="Попередній сезон"
            onClick={() => choose(data.previousId)}
          >
            <ArrowLeft size={19} />
          </button>
          <h2 className="ui-heading text-xl">{seasonTitle(data.id)}</h2>
          <button
            type="button"
            className="ui-icon-btn"
            aria-label="Наступний сезон"
            disabled={!data.nextId}
            onClick={() => data.nextId && choose(data.nextId)}
          >
            <ArrowRight size={19} />
          </button>
        </div>
        {data.nextId ? (
          <button className="ui-link text-mark" type="button" onClick={() => choose()}>
            Поточний сезон
          </button>
        ) : (
          <p className="cp-note">Щомісяця за київським часом</p>
        )}
      </div>
      <ol className="cp-leagues" aria-label="Пороги ліг">
        {(Object.keys(leagues) as League[]).map((league) => {
          const item = leagues[league];
          return (
            <li
              key={league}
              aria-current={league === data.me?.league ? 'step' : undefined}
              style={{ '--league': item.color } as CSSProperties}
            >
              <Medal league={league} />
              <span className="cp-name">
                <strong>{item.title}</strong>
                <small>{item.minimum}+ балів</small>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="cp-columns">
        <section className="cp-block">
          <div className="cp-row">
            <h3 className="ui-heading text-lg">Таблиця сезону</h3>
            <span className="cp-note">П / Н / Пор. · бали</span>
          </div>
          {data.board.length ? (
            <ol className="cp-ranks">
              {data.board.map((row) => (
                <StandingRow key={row.place + '-' + row.callsign} row={row} />
              ))}
            </ol>
          ) : (
            <p className="cp-empty">У цьому сезоні ще немає завершених рейтингових дуелей.</p>
          )}
        </section>
        <aside className="cp-block cp-stack">
          <h3 className="ui-heading flex items-center gap-2">
            <Trophy size={18} className="text-mark" />
            Ваша ліга
          </h3>
          {data.me ? (
            <>
              <div className="cp-row">
                <Medal league={data.me.league} />
                <span className="cp-name grow">
                  <strong>{leagues[data.me.league].title}</strong>
                  <small>
                    Місце · {data.me.place}　Матчів · {data.me.matches}
                  </small>
                </span>
                <strong className="text-xl text-mark">{data.me.points}</strong>
              </div>
              <p className="cp-note">
                Перемоги · {data.me.wins}　Нічиї · {data.me.draws}　Поразки · {data.me.losses}
              </p>
            </>
          ) : (
            <p className="cp-note">
              {data.nextId
                ? 'За цей місяць немає вашого результату.'
                : 'Завершіть рейтингову дуель, щоб отримати місце в таблиці.'}
            </p>
          )}
          <p className="cp-note">
            У таблиці до 100 гравців. Сезон починається з 1000 балів. До них додаються всі зміни ELO
            за місяць. Загальний рейтинг зберігається між сезонами.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function SeasonPage() {
  const competition = useCompetition();
  const [month, choose] = useState<string>();
  const load = useCallback(
    (signal: AbortSignal) => competition.season(signal, month),
    [competition, month],
  );
  const state = useCompetitionData(load);
  return <ReadPanel state={state}>{(data) => <Standings data={data} choose={choose} />}</ReadPanel>;
}
