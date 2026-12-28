import { useState } from 'react';
import { LogIn, Swords } from 'lucide-react';
import type { FormatSelection } from './FormatPicker';
import type { DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';
import type { QueueNotice } from '../engine/lobby';
import { DUEL_TOPIC_META, FORMAT_LABELS, effectiveEloPct } from '../engine/formats';
import { RankedOptions } from './RankedOptions';
import { DuelRules } from './DuelRules';
import { QueueStatus } from './QueueStatus';
import { JoinRoom } from './JoinRoom';
import type { RankedProps } from './RankedProps';

const QUEUE_NOTICE_TEXT: Record<QueueNotice, string> = {
  expired: 'Пошук завершився без суперника. Спробуйте ще раз.',
  interrupted: 'Пошук перервано: зв’язок із сервером втрачено. Почніть пошук знову.',
};

export function StandardDuel(props: RankedProps & FormatSelection) {
  const { profile, connection, queue, queueNotice, syncedAt, error, actions, onSignIn } = props;
  const { setFormat } = props;
  const format = queue?.format ?? props.format;
  const [topic, setTopic] = useState<DuelTopic>(queue?.topic ?? 'all');
  const [difficulty, setDifficulty] = useState<ModeDifficulty>(queue?.difficulty ?? 'medium');
  const live = connection === 'open';
  const searching = queue !== null;
  const eloPct = effectiveEloPct(topic, difficulty);

  return (
    <div className="cp-setup">
      <DuelRules
        title="Формат рейтингової дуелі"
        onOpenTutorial={props.onOpenTutorial}
        searching={searching}
        format={format}
        setFormat={setFormat}
      />
      <RankedOptions
        topic={topic}
        setTopic={setTopic}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        searching={searching}
        eloPct={eloPct}
        isBlitz={format === 'blitz'}
      />

      <aside className="cp-block cp-setup-start @container text-sm">
        {queueNotice !== null && !searching && (
          <p role="status" className="ui-notice p-3 text-ink-2">
            {QUEUE_NOTICE_TEXT[queueNotice]}
          </p>
        )}

        <div className="space-y-3">
          {!profile.isAuthenticated ? (
            <div className="space-y-3 pt-1">
              <div>
                <p className="ui-heading text-base">Рейтингові дуелі доступні після входу</p>
                <p className="mt-1 text-pretty text-ink-2">
                  Увійдіть, щоб грати з живими суперниками на Elo або створювати кімнати з друзями.
                </p>
              </div>
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold w-full">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Увійти для дуелей
              </button>
            </div>
          ) : searching ? (
            <div className="space-y-3 rounded-[var(--ui-radius)] bg-well p-4">
              <QueueStatus queue={queue} syncedAt={syncedAt} />
              <button
                type="button"
                onClick={() => actions.queueLeave()}
                className="ui-btn ui-btn-secondary w-full"
              >
                Скасувати пошук
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="ui-heading flex items-center gap-2 text-base">
                <Swords size={17} aria-hidden="true" />
                Суперник
              </h2>
              <button
                type="button"
                disabled={!live}
                onClick={() => actions.queueJoin(format, 'classic', topic, difficulty)}
                className="ui-btn ui-btn-gold w-full min-h-12 flex-col gap-0.5"
              >
                <span>Знайти суперника</span>
                <span className="text-xs font-medium text-balance">
                  {FORMAT_LABELS[format]} · {DUEL_TOPIC_META[topic].shortLabel} · Elo&nbsp;{eloPct}%
                </span>
              </button>

              <button
                type="button"
                disabled={!live}
                onClick={() => actions.createRoom(format, 'classic', topic, difficulty)}
                className="ui-btn ui-btn-secondary w-full"
              >
                Створити кімнату
              </button>

              <JoinRoom live={live} join={actions.joinRoom} />
            </div>
          )}

          {profile.isAuthenticated && connection !== 'open' && (
            <p role="status" className="mt-3 text-sm text-ink-2">
              {connection === 'closed'
                ? 'Немає зв’язку з сервером. Оновіть сторінку, щоб знову підключитися.'
                : 'Підключаємося до сервера…'}
            </p>
          )}
          {error && (
            <p role="alert" className="ui-alert mt-3 p-3 text-sm font-medium">
              {error}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
