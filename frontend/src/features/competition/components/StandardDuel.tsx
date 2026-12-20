import { useState } from 'react';
import { LogIn } from 'lucide-react';
import type { BattleFormat, DuelTopic } from '../../../types/battle';
import type { ModeDifficulty } from '../../../types/curriculum';
import { WORLD_MAP } from '../../../data/topics';
import type { QueueNotice } from '../engine/lobby';
import { DUEL_TOPIC_META, effectiveEloPct } from '../engine/formats';
import { RankedOptions } from './RankedOptions';
import { DuelRules } from './DuelRules';
import { QueueStatus } from './QueueStatus';
import { JoinRoom } from './JoinRoom';
import type { RankedProps } from './RankedProps';

const QUEUE_NOTICE_TEXT: Record<QueueNotice, string> = {
  expired: 'Пошук завершився без суперника. Спробуйте ще раз.',
  interrupted: 'Пошук перервано: зв’язок із сервером втрачено. Почніть пошук знову.',
};

export function StandardDuel(props: RankedProps) {
  const {
    selectedWorld,
    profile,
    connection,
    queue,
    queueNotice,
    syncedAt,
    error,
    actions,
    onSignIn,
  } = props;
  const [selectedFormat, setFormat] = useState<BattleFormat>(queue?.format ?? 'duel');
  const [topic, setTopic] = useState<DuelTopic>(queue?.topic ?? 'all');
  const [difficulty, setDifficulty] = useState<ModeDifficulty>(queue?.difficulty ?? 'medium');
  const activeWorld = WORLD_MAP[selectedWorld];
  const vault = selectedWorld === 'treasure';
  const format = vault ? 'duel' : selectedFormat;
  const live = connection === 'open';
  const searching = queue !== null;

  const eloPct = effectiveEloPct(topic, difficulty);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      <DuelRules {...props} searching={searching} format={format} setFormat={setFormat} />
      <aside className="ui-panel @container min-w-0 space-y-5 p-4 text-sm sm:p-5 lg:sticky lg:top-20 lg:col-span-5">
        {queueNotice !== null && !searching && (
          <p role="status" className="ui-notice p-3 text-ink-2">
            {QUEUE_NOTICE_TEXT[queueNotice]}
          </p>
        )}

        <RankedOptions
          {...{ topic, setTopic, difficulty, setDifficulty, searching, eloPct, vault }}
        />

        <div className="border-t border-hair pt-4">
          {!profile.isAuthenticated ? (
            <div className="space-y-3">
              <div>
                <p className="ui-heading text-base">Онлайн-дуелі доступні після входу</p>
                <p className="mt-1 text-pretty text-ink-2">
                  Увійдіть в акаунт, щоб шукати суперників або створювати кімнати для друзів. Без
                  входу можна проходити курси й тренуватися самостійно.
                </p>
              </div>
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold w-full">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Увійти для дуелей
              </button>
            </div>
          ) : searching ? (
            <div className="space-y-3 rounded-lg border border-hair bg-well p-4">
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
              <button
                type="button"
                disabled={!live}
                onClick={() => actions.queueJoin(format, selectedWorld, topic, difficulty)}
                className="ui-btn ui-btn-gold w-full !min-h-12 flex-col !gap-0.5"
              >
                <span>Знайти суперника</span>
                <span className="text-xs font-medium text-balance">
                  {activeWorld.name} · {DUEL_TOPIC_META[topic].shortLabel} · ELO&nbsp;{eloPct}%
                </span>
              </button>

              <button
                type="button"
                disabled={!live}
                onClick={() => actions.createRoom(format, selectedWorld, topic, difficulty)}
                className="ui-btn ui-btn-secondary w-full"
              >
                Створити кімнату
              </button>

              <JoinRoom live={live} join={actions.joinRoom} />
            </div>
          )}

          {profile.isAuthenticated && connection !== 'open' && (
            <p role="status" className="mt-3 text-xs text-ink-3">
              {connection === 'closed'
                ? 'Немає зв’язку з сервером. Оновіть сторінку, щоб знову підключитися.'
                : 'Підключаємося до сервера…'}
            </p>
          )}
          {error && (
            <p role="alert" className="ui-alert mt-3 p-3 text-xs font-medium">
              {error}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
