import { Check, Clock3, Heart, Lightbulb, LogOut, X } from 'lucide-react';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { WORLD_MAP } from '../../data/topics';
import { TreasureGem } from '../games/TreasureGem';
import { loadGameProgress } from '../../services/gameProgress';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleFormat, BattleView } from '../../types/battle';
import { Modal } from '../Modal';
import { ExpandStage } from '../modes/ExpandStage';
import {
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  type BattleScreen,
  type ChoiceState,
  type SeatModel,
} from './battlePresenter';
import { BattleMath } from './BattleMath';
import { DuelArt } from './DuelArt';
import './themedRound.css';

interface ThemedRoundProps {
  battle: BattleView;
  screen: BattleScreen;
  pick: (slot: number) => void;
  actions: Pick<BattleActions, 'requestHint' | 'leaveRoom'>;
  error: string | null;
  playerId?: string;
}

const STATES: Record<ChoiceState, string> = {
  open: 'idle',
  picked: 'picked',
  correct: 'correct',
  wrong: 'wrong',
  locked: 'other',
};

function Seat({ seat, format, damage }: { seat: SeatModel; format: BattleFormat; damage: number }) {
  const lives = Math.max(0, 5 - damage);
  return (
    <div className="md-seat" data-me={seat.isYou}>
      <span>
        {seat.name}
        {!seat.connected && ' · офлайн'}
      </span>
      {format === 'battle' ? (
        <>
          <span className="md-hearts" role="img" aria-label={'Життів — ' + lives + ' із 5'}>
            {[0, 1, 2, 3, 4].map((n) => (
              <Heart key={n} size={19} fill={n < lives ? 'currentColor' : 'none'} />
            ))}
          </span>
          <small>Шкода · {seat.score}</small>
        </>
      ) : (
        <strong>
          {seat.score}
          {format === 'race' && <small> / 15</small>}
        </strong>
      )}
    </div>
  );
}

/** All interaction and reveal states come from the common server-backed view model. */
export function ThemedRound({ battle, screen, pick, actions, error, playerId }: ThemedRoundProps) {
  const { mode, round } = battle;
  const format = battle.format ?? 'duel';
  const [leaving, setLeaving] = useState(false);
  const [focus, setFocus] = useState<{ id: string; slot: number }>();
  const chest = useRef<HTMLDivElement>(null);
  const gear = useMemo(() => loadGameProgress(playerId), [playerId]);
  if (!round || !mode || mode === 'classic' || !screen.stem) return null;
  const won =
    mode === 'treasure' &&
    round.revealed &&
    round.myChoiceId !== null &&
    round.myChoiceId === round.correctChoiceId;
  const cfg = WORLD_MAP[mode];
  const seconds = screen.timerSeconds;
  const duration = DIFFICULTY_META[battle.difficulty ?? 'medium'].roundSec;
  const highlighted = round.myChoiceId
    ? round.choices.findIndex((c) => c.id === round.myChoiceId) + 1
    : focus?.id === round.id && screen.canAnswer && !screen.choices[focus.slot]?.disabled
      ? focus.slot + 1
      : 0;
  const hinted = Boolean(round.excludedChoiceId);
  return (
    <main
      className="play-arena md-round"
      data-mode={mode}
      data-arena
      data-theme="dark"
      aria-labelledby="battle-title"
    >
      <div className="md-stage">
        <header className="md-header">
          <button
            type="button"
            aria-label="Меню дуелі"
            title="Вийти з дуелі"
            className="arena-btn icon"
            onClick={() => setLeaving(true)}
          >
            <LogOut size={17} />
          </button>
          <strong>{cfg.name}</strong>
          <span className="md-caption">
            {FORMAT_LABELS[format]}
            {battle.topic && <span>{' · ' + DUEL_TOPIC_META[battle.topic].shortLabel}</span>}
          </span>
          <span className="md-index">
            <span className="sr-only">Питання </span>
            {round.index + 1} / {round.total}
          </span>
          <span className="md-timer" role="timer" data-low={seconds !== null && seconds < 5}>
            <Clock3 size={17} />
            {seconds === null ? '—' : seconds + ' с'}
          </span>
          {battle.format === 'duel' && (
            <button
              type="button"
              className="arena-btn md-hint"
              data-testid="use-hint"
              aria-label={hinted ? 'Підказку використано' : 'Підказка −1 бал'}
              title={hinted ? 'Підказку використано' : 'Виключити один хибний варіант за 1 бал'}
              disabled={hinted || !screen.canAnswer}
              onClick={() => actions.requestHint(round.id)}
            >
              {hinted ? <Check size={17} /> : <Lightbulb size={17} />}
              <span>{hinted ? 'Використано' : 'Підказка'}</span>−1
            </button>
          )}
          <ExpandStage />
        </header>
        <div className="md-deadline" aria-hidden="true">
          <div
            style={
              {
                '--md-time': Math.min(1, Math.max(0, (seconds ?? 0) / duration)) * 100 + '%',
              } as CSSProperties
            }
          />
        </div>
        <div className="md-scoreboard">
          {screen.seats.map((seat, i) => (
            <Seat
              key={seat.key}
              seat={seat}
              format={format}
              damage={screen.seats[1 - i]?.score ?? 0}
            />
          ))}
          <div className="md-motif" ref={chest} data-win={won} aria-hidden="true">
            <DuelArt
              world={mode}
              skin={gear.skin}
              badge={gear.badge}
              index={highlighted}
              correctIndex={screen.choices.findIndex((choice) => choice.state === 'correct') + 1}
            />
          </div>
        </div>
        <section className="md-console">
          <h1 id="battle-title" aria-live="polite" className="ui-title">
            <BattleMath text={screen.stem ?? ''} />
          </h1>
          <div className="md-choices">
            {screen.choices.map((choice, i) => (
              <button
                type="button"
                key={choice.id}
                data-testid="battle-choice"
                data-state={STATES[choice.state]}
                aria-keyshortcuts={String(i + 1)}
                disabled={choice.disabled}
                onClick={() => pick(i)}
                onPointerEnter={() => setFocus({ id: round.id, slot: i })}
                onPointerLeave={() => setFocus(undefined)}
                onFocus={() => setFocus({ id: round.id, slot: i })}
                onBlur={() => setFocus(undefined)}
              >
                {mode === 'treasure' ? (
                  <TreasureGem
                    number={i + 1}
                    chest={won && choice.state === 'correct' ? chest : undefined}
                  />
                ) : mode === 'terminal' ? (
                  <kbd className="md-prompt">{'› 0' + (i + 1)}</kbd>
                ) : (
                  <span className="md-switch">
                    <kbd>{i + 1}</kbd>
                    <span aria-hidden="true" />
                  </span>
                )}
                <span className="md-choice-text">
                  <BattleMath text={choice.label} />
                  {choice.note && <small>{choice.note}</small>}
                </span>
                {choice.state === 'correct' && <Check size={20} aria-hidden="true" />}
                {choice.state === 'wrong' && <X size={20} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <footer className="md-footer">
            <p role="status" data-error={Boolean(error)}>
              {error || screen.subtitle}
            </p>
            <span aria-hidden="true">Клавіші 1–4</span>
          </footer>
        </section>
      </div>
      {leaving && (
        <Modal
          label="Завершити дуель?"
          onClose={() => setLeaving(false)}
          className="!max-w-sm"
          closeOnBackdrop
        >
          <section className="md-exit">
            <h2 className="ui-heading text-xl">Завершити дуель?</h2>
            <span>
              {cfg.name} · Кімната {battle.roomCode}
            </span>
            <p>Якщо вийти зараз, дуель завершиться для обох гравців.</p>
            <button type="button" className="arena-btn" onClick={() => setLeaving(false)}>
              Продовжити
            </button>
            {screen.canLeave && (
              <button type="button" className="arena-btn" onClick={() => actions.leaveRoom()}>
                {screen.leaveLabel}
              </button>
            )}
          </section>
        </Modal>
      )}
    </main>
  );
}
