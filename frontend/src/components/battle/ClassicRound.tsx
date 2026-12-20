import { Clock3, Ghost, LogOut } from 'lucide-react';
import { WORLD_MAP } from '../../data/topics';
import type { BattleRound, BattleView } from '../../types/battle';
import type { BattleActions } from '../../hooks/useBattleSocket';
import { BattleMath } from './BattleMath';
import {
  type BattleScreen,
  type ChoiceModel,
  FORMAT_LABELS,
  DUEL_TOPIC_META,
  PRACTICE_LABELS,
  matchRules,
} from './battlePresenter';

interface Props {
  battle: BattleView;
  round: BattleRound;
  screen: BattleScreen;
  error: string | null;
  actions: BattleActions;
  pick: (index: number) => void;
}
const CHOICE_STATE: Record<ChoiceModel['state'], string> = {
  open: 'idle',
  picked: 'picked',
  correct: 'correct',
  wrong: 'wrong',
  locked: 'other',
};

export function ClassicRound({ battle, round, screen, error, actions, pick }: Props) {
  const ghost = battle.settings?.kind === 'ghost';
  const answered =
    ghost &&
    round.seatAnswers.some((answer) => answer.seatIndex !== battle.youSeatIndex && answer.answered);
  const format = battle.format ?? 'duel';
  return (
    <main
      aria-labelledby="battle-title"
      data-mode="classic"
      data-round={round.index + 1}
      className="ui-sheet !max-w-4xl space-y-5"
    >
      <div className="flex items-center justify-between gap-2 text-sm">
        <details className="relative">
          <summary className="ui-link cursor-pointer">
            <LogOut size={16} />
            Вийти
          </summary>
          <div className="ui-panel absolute z-10 mt-2 w-60 p-4">
            <p>
              {ghost ? 'Відтворення запису завершиться.' : 'Дуель завершиться для обох гравців.'}
            </p>
            <button
              type="button"
              className="ui-link mt-3 text-bad"
              onClick={() => actions.leaveRoom()}
            >
              {screen.leaveLabel}
            </button>
          </div>
        </details>
        <span>
          {FORMAT_LABELS[format]} · {round.index + 1} / {round.total}
        </span>
        <span role="timer" className="flex items-center gap-1.5 tabular-nums text-mark">
          {screen.timerSeconds === null ? (
            'Розбір'
          ) : (
            <>
              <Clock3 size={16} />
              {screen.timerSeconds} с
            </>
          )}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {screen.seats.map((seat, i) => (
          <div className="ui-card min-w-0 p-4" key={seat.key}>
            <div className="flex flex-wrap items-center justify-between gap-1 font-semibold">
              <span className="break-all">
                {seat.name}
                {!seat.connected && ' · офлайн'}
              </span>
              <b className={seat.isYou ? 'text-mark' : ''}>
                {format === 'battle'
                  ? Math.max(0, 5 - (screen.seats[1 - i]?.score ?? 0)) + ' / 5 ♥'
                  : seat.score + (format === 'race' ? ' / 15' : '')}
              </b>
            </div>
            {ghost && !seat.isYou && (
              <span
                role="status"
                data-testid="ghost-playback"
                data-answered={answered}
                className="flex items-center gap-1 text-xs mt-1.5 text-mark"
              >
                <Ghost size={16} aria-hidden="true" />
                {answered
                  ? 'Привид відповів'
                  : round.revealed
                    ? 'Час вичерпано'
                    : 'Відтворення запису'}
              </span>
            )}
            {format === 'battle' && (
              <span className="text-xs text-ink-2">Завдано шкоди · {seat.score}</span>
            )}
          </div>
        ))}
      </div>
      <section className="ui-panel p-4 sm:p-8">
        <p className="ui-label">
          {battle.settings ? PRACTICE_LABELS[battle.settings.kind] : WORLD_MAP.classic.name} ·{' '}
          {battle.topic && DUEL_TOPIC_META[battle.topic].shortLabel}
        </p>
        <h2 id="battle-title" className="ui-heading mt-3 text-xl sm:text-2xl">
          <BattleMath text={screen.stem ?? round.stem} />
        </h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {screen.choices.map((choice, i) => (
            <button
              key={choice.id}
              type="button"
              className="ui-choice !justify-start !p-4 gap-3 min-w-0"
              data-testid="battle-choice"
              disabled={choice.disabled}
              data-state={CHOICE_STATE[choice.state]}
              onClick={() => pick(i)}
              style={{
                borderColor:
                  choice.state === 'correct'
                    ? 'var(--ui-good)'
                    : choice.state === 'wrong'
                      ? 'var(--ui-bad)'
                      : choice.state === 'picked'
                        ? 'var(--ui-mark)'
                        : undefined,
                opacity: choice.state === 'locked' ? 0.55 : 1,
              }}
            >
              <span className="ui-answer-key">{i + 1}</span>
              <span className="min-w-0 break-words text-left">
                <BattleMath text={choice.label} />
                {choice.note && <small className="block">{choice.note}</small>}
              </span>
            </button>
          ))}
        </div>
        <p role="status" className="mt-5 text-sm text-ink-2">
          {error || screen.subtitle}
        </p>
      </section>
      <p className="text-sm text-ink-2">{matchRules(battle)}</p>
    </main>
  );
}
