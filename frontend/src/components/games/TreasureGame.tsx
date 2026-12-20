import { treasureReplay, type TreasureReplay } from '../../engine/games/treasure';
import { TreasureResults } from '../../features/treasure/components/TreasureResults';
import { useTreasureRound } from '../../features/treasure/hooks/useTreasureRound';
import type { TreasureLinks } from '../../features/treasure/types';
import { FitFormula } from '../FitFormula';
import { Catch } from './Catch';
import type { RunProps } from './PlayFrame';
import { TreasureBoard, TreasureQuestion } from './TreasureBoard';

export function TreasureGame({
  cards,
  history,
  seed,
  previous,
  onExit,
  onReplay,
  replay,
  grant,
  onRecord,
  ...links
}: Omit<RunProps, 'onReplay'> &
  TreasureLinks & {
    replay?: TreasureReplay;
    onReplay: (next: TreasureReplay) => void;
  }) {
  const { state, answer, collect } = useTreasureRound({
    cards,
    history,
    seed,
    replay,
    grant,
    onRecord,
  });
  const { phase, phaseEnd, card, answered, loot } = state;

  if (phase === 'done') {
    return (
      <TreasureResults
        state={state}
        previous={previous}
        onExit={onExit}
        onReplay={() => onReplay(treasureReplay(state))}
        {...links}
      />
    );
  }

  const index = phase === 'feedback' ? answered - 1 : answered;
  return (
    <TreasureBoard score={loot.score} end={state.end} onExit={onExit}>
      {phase === 'catch' && (
        <Catch
          key={state.waves}
          drops={state.drops}
          startedAt={state.phaseAt}
          end={phaseEnd}
          taken={loot.taken}
          boostUntil={state.phaseAt + loot.boostUntilMs}
          score={loot.score}
          onCollect={collect}
        />
      )}
      {card && (
        <TreasureQuestion
          gear={previous}
          score={loot.score}
          progress={state.progress}
          retry={state.retry}
          waves={state.waves}
          pick={answer}
          index={index}
          title={card.title}
          conditions={card.conditions && <FitFormula latex={card.conditions} />}
          options={card.options.map((option, i) => ({
            id: index + '-' + i,
            disabled: phase !== 'question',
            content: <FitFormula latex={option} displayMode />,
            state:
              phase === 'question'
                ? 'idle'
                : option === card.correct
                  ? 'correct'
                  : option === state.selected
                    ? 'wrong'
                    : 'other',
          }))}
        />
      )}
    </TreasureBoard>
  );
}
