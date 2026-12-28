import { BotPortrait } from '../../features/competition/components/BotPortrait';
import { useEffect, useRef, useState } from 'react';
import { Check, History, Link2, RotateCcw } from 'lucide-react';
import { BattleHeading } from './BattleHeading';
import { ClassicRound } from './ClassicRound';
import { BattleReview, type ReviewLinks } from './BattleReview';
import { useRoundAnswer } from '../../features/competition/hooks/useRoundAnswer';
import { useElapsed } from '../../features/competition/hooks/useElapsed';
import { BOT_ROSTER } from '../../features/competition/engine/botDuel';
import { soundEngine } from '../../services/sound';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleView as BattleSnapshot, DuelPage } from '../../types/battle';
import { describeBattle, remainingFor, type ConnectionState } from './battlePresenter';

interface BattleViewProps extends ReviewLinks {
  onPage?: (page: DuelPage) => void;
  onRematch?: () => void;
  battle: BattleSnapshot;
  playerId?: string;
  connection: ConnectionState;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
}

export function BattleView({
  battle,
  connection,
  syncedAt,
  error,
  actions,
  onAsk,
  onCourse,
  onReview,
  onPage,
  onRematch,
}: BattleViewProps) {
  const elapsed = useElapsed(syncedAt, battle.status === 'playing' || battle.deadlineInMs !== null);
  const screen = describeBattle(battle, connection, remainingFor(battle, elapsed));
  const you = battle.youSeatIndex === null ? undefined : battle.seats[battle.youSeatIndex];
  const opp = battle.seats.find((s) => !s.isYou);
  const round = battle.round;
  const pick = useRoundAnswer(round, screen.choices, connection, error, actions.submitAnswer);
  const [copiedLink, setCopiedLink] = useState(false);
  const playedFinishRef = useRef<string>('');

  const wonMatch =
    battle.status === 'finished' &&
    Boolean(battle.result?.winnerTeamId && you && battle.result.winnerTeamId === you.teamId);
  const lostMatch =
    battle.status === 'finished' &&
    Boolean(battle.result?.winnerTeamId && you && battle.result.winnerTeamId !== you.teamId);
  const botProfile =
    battle.settings?.kind === 'bot' && opp
      ? BOT_ROSTER.find((b) => opp.callsign === b.name || opp.callsign.startsWith(`${b.name} (`))
      : undefined;

  useEffect(() => {
    if (battle.status !== 'finished') return;
    const key = `${battle.roomCode}-${battle.seed}`;
    if (playedFinishRef.current === key) return;
    playedFinishRef.current = key;
    if (wonMatch) soundEngine.playVictory();
    else if (lostMatch) soundEngine.playDefeat();
  }, [battle.roomCode, battle.seed, battle.status, lostMatch, wonMatch]);

  const inviteUrl =
    typeof window !== 'undefined' && battle.roomCode
      ? `${window.location.origin}${window.location.pathname}#duels/join/${battle.roomCode}`
      : '';

  if (round && screen.stem) {
    return (
      <ClassicRound
        battle={battle}
        round={round}
        screen={screen}
        pick={pick}
        actions={actions}
        error={error}
      />
    );
  }

  return (
    <main
      aria-labelledby="battle-title"
      data-status={battle.status}
      data-kind={battle.settings?.kind}
      className="ui-sheet mx-auto flex w-full max-w-3xl flex-col gap-4"
    >
      <BattleHeading battle={battle} screen={screen} />
      {error && (
        <p role="alert" className="ui-alert p-3.5 text-sm">
          {error}
        </p>
      )}

      <ul
        className="divide-y divide-hair overflow-hidden rounded-xl border border-hair bg-sheet"
        aria-label="Гравці"
      >
        {screen.seats.map((seat) => (
          <li
            key={seat.key}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            {botProfile && !seat.isYou && <BotPortrait bot={botProfile} size={38} />}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                {seat.name}
                {seat.isHost && <span className="ui-label ml-2">господар</span>}
              </p>
              <p className="ui-label mt-0.5">
                {seat.tierName} · {seat.ratingPoints}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {battle.status === 'waiting' && (
                <span className={seat.ready ? 'text-good' : 'text-ink-3'}>
                  {seat.ready ? 'готовий' : 'не готовий'}
                </span>
              )}
              {!seat.connected && <span className="text-bad">немає зв’язку</span>}
              <span
                data-testid={seat.isYou ? 'my-score' : 'opponent-score'}
                className="font-semibold tabular-nums"
              >
                {seat.score}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <BattleReview battle={battle} onCourse={onCourse} onReview={onReview} onAsk={onAsk} />
      {screen.resultLine && (
        <div className="ui-panel space-y-1.5 p-4 text-sm">
          <p>{screen.resultLine}</p>
          {screen.ratingLine && (
            <span className="block text-sm text-mark tabular-nums">{screen.ratingLine}</span>
          )}
          {botProfile && battle.status === 'finished' && (
            <p className="border-t border-hair pt-2 text-xs italic text-ink-2">
              <strong className="not-italic text-ink">{botProfile.name}:</strong> «
              {wonMatch ? botProfile.loseQuote : botProfile.winQuote}»
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {battle.status === 'waiting' && battle.origin === 'friend' && inviteUrl && (
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(inviteUrl).then(() => {
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 2000);
              });
            }}
          >
            {copiedLink ? <Check size={16} className="text-good" /> : <Link2 size={16} />}
            {copiedLink ? 'Посилання скопійовано' : 'Скопіювати посилання'}
          </button>
        )}
        {battle.status === 'finished' && onRematch && (
          <button type="button" onClick={onRematch} className="ui-btn ui-btn-gold">
            <RotateCcw size={16} aria-hidden="true" />
            Реванш
          </button>
        )}
        {battle.status === 'finished' && onPage && (
          <button
            type="button"
            onClick={() => {
              actions.leaveRoom();
              onPage('history');
            }}
            className="ui-btn ui-btn-secondary"
          >
            <History size={16} aria-hidden="true" />
            Історія та розбір
          </button>
        )}
        {screen.canToggleReady && you && (
          <button
            type="button"
            onClick={() => actions.setReady(!you.ready)}
            className="ui-btn ui-btn-primary"
          >
            {screen.readyLabel}
          </button>
        )}
        {screen.canRetry && (
          <button
            type="button"
            onClick={() => actions.retrySettlement()}
            className="ui-btn ui-btn-primary"
          >
            Зберегти ще раз
          </button>
        )}
        {screen.canLeave && (
          <button
            type="button"
            onClick={() => actions.leaveRoom()}
            className="ui-btn ui-btn-secondary"
          >
            {screen.leaveLabel}
          </button>
        )}
      </div>
    </main>
  );
}
