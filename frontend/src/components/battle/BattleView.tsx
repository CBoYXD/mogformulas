import { Ghost } from 'lucide-react';
import { ThemedRound } from './ThemedRound';
import { TreasureDuel } from './TreasureDuel';
import { BattleHeading } from './BattleHeading';
import { ClassicRound } from './ClassicRound';
import { BattleReview, type ReviewLinks } from './BattleReview';
import { useRoundAnswer } from '../../features/competition/hooks/useRoundAnswer';
import { useElapsed } from '../../features/competition/hooks/useElapsed';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleView as BattleSnapshot, DuelPage } from '../../types/battle';
import { describeBattle, remainingFor, type ConnectionState } from './battlePresenter';

interface BattleViewProps extends ReviewLinks {
  onPage?: (page: DuelPage) => void;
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
  playerId,
}: BattleViewProps) {
  const elapsed = useElapsed(syncedAt, battle.status === 'playing' || battle.deadlineInMs !== null);
  const screen = describeBattle(battle, connection, remainingFor(battle, elapsed));
  const you = battle.youSeatIndex === null ? undefined : battle.seats[battle.youSeatIndex];
  const round = battle.round;
  const sceneMode = battle.mode ?? 'classic';
  const pick = useRoundAnswer(round, screen.choices, connection, error, actions.submitAnswer);
  if (battle.treasure && battle.status === 'playing' && connection === 'open') {
    return (
      <TreasureDuel
        treasure={battle.treasure}
        round={round}
        screen={screen}
        playerId={playerId}
        syncedAt={syncedAt}
        pick={pick}
        actions={actions}
        error={error}
      />
    );
  }
  if (round && screen.stem) {
    if (sceneMode === 'classic') {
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
      <ThemedRound
        battle={battle}
        screen={screen}
        pick={pick}
        actions={actions}
        error={error}
        playerId={playerId}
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
            <div className="min-w-0">
              <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                {seat.name}
                {seat.isHost && <span className="ui-label ml-2">господар</span>}
              </p>
              <p className="ui-label mt-0.5">
                {seat.tierName} · {seat.ratingPoints}
                {seat.teamName !== null && ` · ${seat.teamName}`}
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
        <p className="ui-panel p-4 text-sm">
          {screen.resultLine}
          {screen.ratingLine && (
            <span className="mt-1 block text-sm text-mark tabular-nums">{screen.ratingLine}</span>
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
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
        {battle.status === 'finished' &&
          battle.mode === 'classic' &&
          battle.format === 'duel' &&
          !battle.settings &&
          onPage && (
            <button
              type="button"
              onClick={() => {
                actions.leaveRoom();
                onPage('ghost');
              }}
              className="ui-btn ui-btn-secondary"
            >
              <Ghost size={17} />
              Мої записи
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
