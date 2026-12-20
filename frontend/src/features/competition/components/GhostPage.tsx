import { Ghost, Play, RefreshCw, Lock, Users } from 'lucide-react';
import type { Recording } from '../../../types/competition';
import { useCompetition } from '../hooks/useCompetition';
import { playedAt, topicName } from '../engine/results';
import { useChange, useComparison, useCompetitionData } from '../hooks/useCompetitionData';
import { Notice, ReadPanel } from './Feedback';

function RecordingInfo({ item }: { item: Recording }) {
  return (
    <span className="cp-name grow">
      <strong>
        {topicName(item.topic)} · {item.score} балів
      </strong>
      <small>
        {playedAt(item.playedAt)} · {item.rounds} × {item.seconds} с
      </small>
    </span>
  );
}

function MyRecordings() {
  const competition = useCompetition();
  const state = useCompetitionData(competition.recordings);
  const action = useChange(state.refresh);
  return (
    <section className="cp-block cp-stack">
      <h2 className="ui-heading text-lg">Мої записи</h2>
      <p className="cp-note">
        Зберігаються стандартні рейтингові дуелі в режимі «Класика». Відкритий запис дає друзям
        змогу повторити ваш матч у тому самому темпі. Закрити доступ можна будь-коли.
      </p>
      <Notice notice={action.notice} />
      <ReadPanel state={state}>
        {(data) =>
          data.recordings.length ? (
            <ul>
              {data.recordings.map((item) => (
                <li key={item.id} className="cp-peer-row">
                  <RecordingInfo item={item} />
                  <button
                    type="button"
                    className="ui-link"
                    disabled={action.pending || state.busy}
                    onClick={() =>
                      action.run(
                        () => competition.shareRecording(item.id, !item.shared),
                        item.shared ? 'Доступ закрито.' : 'Запис доступний друзям.',
                      )
                    }
                  >
                    {item.shared ? (
                      <>
                        <Lock size={16} /> Закрити доступ
                      </>
                    ) : (
                      <>
                        <Users size={16} /> Відкрити друзям
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-empty">
              Записів ще немає. Завершіть стандартну рейтингову дуель у класиці.
            </p>
          )
        }
      </ReadPanel>
    </section>
  );
}

interface PlayProps {
  play: (id: string) => void;
  live: boolean;
}

function Opponent({ uid, live, play }: PlayProps & { uid: string }) {
  const state = useComparison(uid);
  return (
    <ReadPanel state={state}>
      {(data) => (
        <div className="cp-stack">
          <div className="cp-row">
            <h3 className="ui-heading">Записи · {data.friend.callsign}</h3>
            <button
              type="button"
              className="ui-link text-sm"
              disabled={state.busy}
              onClick={state.refresh}
            >
              <RefreshCw size={15} />
              Оновити записи
            </button>
          </div>
          {data.recordings.length ? (
            <ul>
              {data.recordings.map((item) => (
                <li key={item.id} className="cp-peer-row">
                  <RecordingInfo item={item} />
                  <button
                    type="button"
                    className="ui-btn ui-btn-gold"
                    disabled={!live}
                    onClick={() => play(item.id)}
                  >
                    <Play size={15} />
                    Зіграти з привидом
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-note">Попросіть друга відкрити запис для гри.</p>
          )}
        </div>
      )}
    </ReadPanel>
  );
}

interface Props extends PlayProps {
  uid?: string;
  select: (id: string) => void;
  friends: () => void;
}
export function GhostPage({ uid, select, friends, live, play }: Props) {
  const competition = useCompetition();
  const state = useCompetitionData(competition.friends);
  return (
    <div className="cp-columns">
      <section className="cp-block cp-stack">
        <h2 className="ui-heading flex items-center gap-2 text-xl">
          <Ghost size={21} className="text-mark" />
          Привид суперника
        </h2>
        <p className="cp-note">
          Відповідайте на ті самі запитання, що й друг у записаному матчі. Позначка біля його імені
          з’явиться в момент записаної відповіді. Тренування не змінює рейтинг.
        </p>
        <ReadPanel state={state}>
          {(data) => {
            const selected = data.friends.find((peer) => peer.uid === uid) ?? data.friends[0];
            return selected ? (
              <div className="cp-stack">
                <label className="cp-stack">
                  <span className="ui-label">Оберіть суперника</span>
                  <select
                    className="ui-input"
                    value={selected.uid}
                    onChange={(event) => select(event.target.value)}
                  >
                    {data.friends.map((peer) => (
                      <option key={peer.uid} value={peer.uid}>
                        {peer.callsign}
                      </option>
                    ))}
                  </select>
                </label>
                <Opponent uid={selected.uid} live={live} play={play} />
              </div>
            ) : (
              <button type="button" className="ui-btn ui-btn-secondary" onClick={friends}>
                Додати друга
              </button>
            );
          }}
        </ReadPanel>
      </section>
      <MyRecordings />
    </div>
  );
}
