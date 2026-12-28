import { useState } from 'react';
import { Check, ChevronRight, RefreshCw, UserPlus, UsersRound, Send } from 'lucide-react';
import type { FriendList, Peer } from '../../../types/competition';
import { useCompetition } from '../hooks/useCompetition';
import { useChange } from '../hooks/useCompetitionData';
import { Notice } from './Feedback';

interface Props {
  data: FriendList;
  selected?: Peer;
  select: (id: string) => void;
  refresh: () => void;
  busy: boolean;
}

export function PeerList({ data, selected, select, refresh, busy }: Props) {
  const competition = useCompetition();
  const [username, change] = useState('');
  const action = useChange(refresh);
  const invite = async () => {
    const name = username.trim();
    if (name && (await action.run(() => competition.invite(name), 'Запит надіслано.'))) change('');
  };
  const remove = (peer: Peer, notice: string) =>
    action.run(() => competition.remove(peer.uid), notice);
  return (
    <section className="cp-stack cp-block cp-peers">
      <form
        className="cp-stack"
        onSubmit={(event) => {
          event.preventDefault();
          void invite();
        }}
      >
        <div className="cp-row">
          <h2 className="cp-friend-title">
            <UserPlus size={19} />
            Додати друга
          </h2>
          <button
            type="button"
            className="ui-icon-btn ui-icon-btn-sm"
            aria-label="Оновити запити"
            title="Оновити запити"
            disabled={busy}
            onClick={refresh}
          >
            <RefreshCw className={busy ? 'animate-spin' : ''} size={15} />
          </button>
        </div>
        <div className="cp-inline">
          <input
            type="text"
            className="ui-input"
            placeholder="Логін друга"
            aria-label="Логін друга"
            value={username}
            maxLength={32}
            minLength={3}
            autoComplete="off"
            onChange={(event) => change(event.target.value)}
          />
          <button
            type="submit"
            className="ui-btn ui-btn-gold"
            disabled={action.pending || username.trim().length < 3}
          >
            <Send size={15} /> Запросити
          </button>
        </div>
      </form>
      <Notice notice={action.notice} />
      <div className="cp-stack cp-contacts-scroll">
        {!!data.incoming.length && (
          <section>
            <h3 className="ui-label">Вхідні запити</h3>
            {data.incoming.map((peer) => (
              <div className="cp-peer-row" key={peer.uid}>
                <strong>{peer.callsign}</strong>
                <div className="cp-row">
                  <button
                    type="button"
                    className="ui-link text-good"
                    disabled={action.pending}
                    onClick={() => action.run(() => competition.accept(peer.uid), 'Друга додано.')}
                  >
                    <Check size={16} />
                    Прийняти
                  </button>
                  <button
                    type="button"
                    className="ui-link"
                    disabled={action.pending}
                    onClick={() => remove(peer, 'Запит відхилено.')}
                  >
                    Відхилити
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
        {!!data.outgoing.length && (
          <section>
            <h3 className="ui-label">Надіслані запити</h3>
            {data.outgoing.map((peer) => (
              <div className="cp-peer-row" key={peer.uid}>
                <strong>{peer.callsign}</strong>
                <button
                  type="button"
                  className="ui-link"
                  disabled={action.pending}
                  onClick={() => remove(peer, 'Запит скасовано.')}
                >
                  Скасувати запит
                </button>
              </div>
            ))}
          </section>
        )}
        <section className="cp-stack cp-contacts">
          <h3 className="cp-count">
            Мої друзі{' '}
            <span>
              <span className="sr-only">· </span>
              {data.friends.length}
            </span>
          </h3>
          {!data.friends.length && (
            <div className="cp-no-friends">
              <UsersRound size={22} aria-hidden="true" />
              <p className="cp-note">
                Запросіть друга за логіном. Після підтвердження він з’явиться у списку.
              </p>
            </div>
          )}
          {data.friends.map((peer) => (
            <button
              type="button"
              key={peer.uid}
              aria-pressed={peer.uid === selected?.uid}
              onClick={() => select(peer.uid)}
              className="cp-peer"
            >
              <span className="cp-avatar">{Array.from(peer.callsign)[0]?.toUpperCase()}</span>
              <span className="cp-name grow">
                <strong>{peer.callsign}</strong>
                <small>{peer.rating} ELO</small>
              </span>
              <ChevronRight size={16} className="text-ink-2" />
            </button>
          ))}
          {selected && (
            <details key={selected.uid}>
              <summary className="cp-note cursor-pointer">Видалити зі списку друзів</summary>
              <p className="cp-note py-2">
                {selected.callsign} втратить доступ до ваших порівнянь і записів.
              </p>
              <button
                type="button"
                className="ui-link text-bad"
                disabled={action.pending}
                onClick={() => remove(selected, 'Дружбу припинено.')}
              >
                Підтвердити видалення
              </button>
            </details>
          )}
        </section>
      </div>
    </section>
  );
}
