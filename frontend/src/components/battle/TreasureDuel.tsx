import { useEffect, useMemo } from 'react';
import { loadGameProgress } from '../../services/gameProgress';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleTreasure, BattleRound } from '../../types/battle';
import { Catch } from '../games/Catch';
import { TreasureBoard, TreasureQuestion } from '../games/TreasureBoard';
import { BattleMath } from './BattleMath';
import type { BattleScreen, ChoiceState } from './battlePresenter';

const STATES = {
  open: 'idle',
  picked: 'picked',
  correct: 'correct',
  wrong: 'wrong',
  locked: 'other',
} as const satisfies Record<ChoiceState, string>;

/** A snapshot describes the local player's own phase. Only the server accepts answers and awards loot. */
export function TreasureDuel({
  treasure,
  round,
  screen,
  playerId,
  syncedAt,
  pick,
  actions,
  error,
}: {
  treasure: BattleTreasure;
  round: BattleRound | null;
  screen: BattleScreen;
  playerId?: string;
  syncedAt: number;
  pick: (slot: number) => void;
  actions: Pick<BattleActions, 'leaveRoom' | 'collectLoot'>;
  error: string | null;
}) {
  const gear = useMemo(() => loadGameProgress(playerId), [playerId]);
  const { wave, deadlineInMs, progress, retry, waves, done } = treasure;
  const score = screen.seats.find((seat) => seat.isYou)?.score ?? 0;
  const opponent = screen.seats.find((seat) => !seat.isYou);
  const end = syncedAt + deadlineInMs;
  useEffect(() => {
    if ((wave?.id || round?.id) && window.scrollY > 0) window.scrollTo(0, 0);
  }, [wave?.id, round?.id]);
  return (
    <main className="ui-sheet mg-games">
      <TreasureBoard end={end} score={score} opponent={opponent} onExit={actions.leaveRoom}>
        {wave ? (
          <Catch
            key={wave.id}
            drops={wave.drops}
            taken={wave.taken}
            startedAt={syncedAt - wave.elapsedMs}
            end={end}
            boostUntil={wave.boostLeftMs > 0 ? syncedAt + wave.boostLeftMs : 0}
            score={score}
            onCollect={(id) => actions.collectLoot(wave.id, id)}
          />
        ) : round ? (
          <TreasureQuestion
            online
            gear={gear}
            score={score}
            progress={progress}
            retry={retry}
            waves={waves}
            index={round.index}
            pick={pick}
            title={<BattleMath text={round.stem} />}
            options={screen.choices.map(({ id, label, state, disabled }) => ({
              id,
              content: <BattleMath text={label} />,
              state: STATES[state],
              disabled,
            }))}
          />
        ) : (
          <section className="ui-panel p-6 text-center" role="status">
            <h2 className="ui-heading">{done ? 'Усі завдання пройдено' : 'Завершуємо гру…'}</h2>
            {done && (
              <p className="mt-2 text-ink-2">
                Ваш результат зафіксовано. Зачекайте на завершення дуелі.
              </p>
            )}
          </section>
        )}
        {error && (
          <p role="alert" className="ui-alert mt-3 p-3 text-sm">
            {error}
          </p>
        )}
      </TreasureBoard>
    </main>
  );
}
