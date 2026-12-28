import type { ReactNode } from 'react';
import { ChartNoAxesColumn, History as HistoryIcon, RefreshCw, Swords } from 'lucide-react';
import type { Comparison, Encounter, Accuracy, TopicComparison } from '../../../types/competition';
import { WORLD_MAP } from '../../../data/topics';
import type { WorldMode } from '../../../types/curriculum';
import { accuracy, comparedSubjects, playedAt, topicName } from '../engine/results';

function modeName(match: Encounter) {
  if (match.mode === 'custom') return 'Власна кімната';
  if (match.mode === 'weakness') return 'Слабкі місця';
  return WORLD_MAP[match.mode as WorldMode]?.name ?? 'Дуель';
}

function AccuracyBar({ sample }: { sample: Accuracy }) {
  const percent = accuracy(sample);
  return (
    <span role="cell" className="cp-result">
      <strong>{percent === null ? '—' : percent + '%'}</strong>
      <span>{percent === null ? 'Немає спроб' : sample.correct + ' з ' + sample.answered}</span>
      <span className="cp-track">
        <span style={{ width: (percent ?? 0) + '%' }} />
      </span>
    </span>
  );
}

function TopicAccuracy({ topics, friend }: { topics: TopicComparison[]; friend: string }) {
  return (
    <section className="cp-block cp-stack cp-topics">
      <h3 className="cp-friend-title">
        <ChartNoAxesColumn size={19} />
        Точність за темами
      </h3>
      <p className="cp-note">Частка правильних відповідей у завершених дуелях.</p>
      <div role="table" aria-label="Точність за темами" className="cp-accuracy-table">
        <div role="row" className="cp-accuracy cp-note">
          <span role="columnheader">Тема</span>
          <span role="columnheader">Ви</span>
          <span role="columnheader">{friend}</span>
        </div>
        {comparedSubjects(topics).map((item) => (
          <div role="row" className="cp-accuracy" key={item.topic}>
            <strong role="rowheader">{topicName(item.topic)}</strong>
            <AccuracyBar sample={item.mine} />
            <AccuracyBar sample={item.theirs} />
          </div>
        ))}
      </div>
    </section>
  );
}

function History({ matches }: { matches: Encounter[] }) {
  return (
    <section className="cp-block cp-stack cp-encounters">
      <h3 className="cp-friend-title">
        <HistoryIcon size={19} />
        Історія протистояння
      </h3>
      {!matches.length ? (
        <p className="cp-note">Зіграйте удвох, щоб побачити рахунок ваших зустрічей.</p>
      ) : (
        <ul className="cp-history">
          {matches.map((match, index) => (
            <li key={match.playedAt + index} className="cp-match">
              <span className="cp-name">
                <strong>
                  {modeName(match)} · {topicName(match.topic)}
                </strong>
                <small>{playedAt(match.playedAt)}</small>
              </span>
              <span
                className="cp-score"
                data-winner={
                  match.myScore > match.theirScore
                    ? 'me'
                    : match.myScore === match.theirScore
                      ? 'draw'
                      : 'them'
                }
              >
                {match.myScore} — {match.theirScore}
              </span>
              <small>
                {match.mode === 'custom' || match.mode === 'weakness'
                  ? 'Без ELO'
                  : (match.delta > 0 ? '+' : '') + match.delta + ' ELO'}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ComparisonPanel({
  data,
  refresh,
  busy,
  onChallenge,
  children,
}: {
  children: ReactNode;
  data: Comparison;
  refresh: () => void;
  busy: boolean;
  onChallenge?: () => void;
}) {
  const { me, them, friend, draws } = data;
  return (
    <>
      <section className="cp-stack cp-block cp-scores" aria-busy={busy}>
        <div className="cp-row">
          <h2 className="ui-heading text-lg">Ви та {friend.callsign}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {onChallenge && (
              <button
                type="button"
                className="ui-btn ui-btn-gold !min-h-9 !px-3 text-sm"
                onClick={onChallenge}
              >
                <Swords size={14} aria-hidden="true" />
                Викликати на дуель
              </button>
            )}
            <button
              type="button"
              className="ui-icon-btn"
              onClick={refresh}
              title="Оновити порівняння"
              aria-label="Оновити порівняння"
              disabled={busy}
            >
              <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
        <div className="cp-versus">
          <div>
            <strong>{me.wins}</strong>
            <span>Ваші перемоги</span>
          </div>
          <div>
            <strong>{draws}</strong>
            <span>Нічиї</span>
          </div>
          <div>
            <strong>{them.wins}</strong>
            <span>Перемоги суперника</span>
          </div>
        </div>
        <div className="cp-streaks">
          <span>Серія перемог</span>
          <span>Ви · {me.streak}</span>
          <span>Суперник · {them.streak}</span>
          <span>Найкраща серія</span>
          <span>Ви · {me.bestStreak}</span>
          <span>Суперник · {them.bestStreak}</span>
        </div>
      </section>
      <TopicAccuracy topics={data.topics} friend={friend.callsign} />
      <History matches={data.history} />
      {children}
    </>
  );
}
