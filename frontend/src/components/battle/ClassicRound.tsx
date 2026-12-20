import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, Bot, Check, Clock3, Flame, Swords, X, Zap } from 'lucide-react';
import type { BattleFormat, BattleRound, BattleView } from '../../types/battle';
import type { BattleActions } from '../../hooks/useBattleSocket';
import { soundEngine } from '../../services/sound';
import { Modal } from '../Modal';
import { BattleMath } from './BattleMath';
import {
  type BattleScreen,
  type ChoiceModel,
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  PRACTICE_LABELS,
} from './battlePresenter';
import './duelArena.css';

interface Props {
  battle: BattleView;
  round: BattleRound;
  screen: BattleScreen;
  error: string | null;
  actions: Pick<BattleActions, 'leaveRoom'>;
  pick: (index: number) => void;
}

const CHOICE_STATE: Record<ChoiceModel['state'], string> = {
  open: 'idle',
  picked: 'picked',
  correct: 'correct',
  wrong: 'wrong',
  locked: 'other',
};

function formatIcon(format: BattleFormat) {
  if (format === 'blitz') return <Zap size={13} aria-hidden="true" />;
  if (format === 'battle') return <Flame size={13} aria-hidden="true" />;
  return <Swords size={13} aria-hidden="true" />;
}

function secondsText(ms: number | null | undefined): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  return `${(ms / 1000).toFixed(1).replace('.', ',')} с`;
}

export function ClassicRound({ battle, round, screen, error, actions, pick }: Props) {
  const [leaving, setLeaving] = useState(false);
  const format: BattleFormat = battle.format ?? 'duel';
  const isBlitz = format === 'blitz' && Boolean(battle.blitz);
  const isBattle = format === 'battle';
  const isBot = battle.settings?.kind === 'bot';

  const durationSec = isBlitz ? 60 : DIFFICULTY_META[battle.difficulty ?? 'medium'].roundSec;
  const seconds = screen.timerSeconds;
  const timePct = Math.min(100, Math.max(0, ((seconds ?? 0) / durationSec) * 100));
  const lowTime = seconds !== null && seconds <= (isBlitz ? 10 : 5);
  const lastTickRef = useRef<number | null>(null);
  const lastOutcomeRef = useRef<string>('');
  const me = screen.seats.find((s) => s.isYou) ?? screen.seats[0];
  const opp = screen.seats.find((s) => !s.isYou) ?? screen.seats[1];
  const myAnswer = round.seatAnswers.find((a) => a.seatIndex === battle.youSeatIndex);
  const oppAnswer = round.seatAnswers.find((a) => a.seatIndex !== battle.youSeatIndex);

  useEffect(() => {
    if (seconds !== null && seconds > 0 && seconds <= 5 && seconds !== lastTickRef.current) {
      lastTickRef.current = seconds;
      soundEngine.playTick();
    }
  }, [seconds]);

  useEffect(() => {
    if (isBlitz && battle.blitz?.last) {
      const marker = `b-${battle.blitz.answered}`;
      if (marker !== lastOutcomeRef.current) {
        lastOutcomeRef.current = marker;
        if (battle.blitz.last.correct) {
          soundEngine.playCorrect('classic', battle.blitz.correct);
          soundEngine.haptic(18);
        } else {
          soundEngine.playWrong('classic');
          soundEngine.haptic([35, 30, 35]);
        }
      }
      return;
    }
    if (round.revealed && myAnswer) {
      const marker = `r-${round.id}`;
      if (marker !== lastOutcomeRef.current) {
        lastOutcomeRef.current = marker;
        if (myAnswer.correct) {
          soundEngine.playCorrect('classic', me?.streak ?? 1);
          soundEngine.haptic(20);
        } else {
          soundEngine.playWrong('classic');
          soundEngine.haptic([40, 30, 40]);
        }
      }
    }
  }, [battle.blitz, isBlitz, me?.streak, myAnswer, round.id, round.revealed]);

  const oppStatus = () => {
    if (!opp) return null;
    if (!opp.connected) return { state: 'offline', text: 'офлайн', live: false };
    if (isBlitz) {
      return { state: 'idle', text: `питання ${opp.answered + 1}`, live: true };
    }
    if (round.revealed && oppAnswer) {
      const t = secondsText(oppAnswer.elapsedMs);
      if (oppAnswer.correct) {
        return {
          state: 'answered',
          text: `+${oppAnswer.points ?? 0}${t ? ` · ${t}` : ''}`,
          live: false,
        };
      }
      return { state: 'wrong', text: oppAnswer.answered ? 'помилка' : 'час вийшов', live: false };
    }
    if (oppAnswer?.answered) {
      return { state: 'answered', text: 'відповів ✓', live: false };
    }
    return { state: 'idle', text: 'думає…', live: true };
  };

  const myStatus = () => {
    if (isBlitz) {
      return {
        state: 'idle',
        text: `відповідей: ${battle.blitz?.answered ?? 0}`,
        live: false,
      };
    }
    if (round.revealed && myAnswer) {
      const t = secondsText(myAnswer.elapsedMs);
      if (myAnswer.correct) {
        return {
          state: 'answered',
          text: `+${myAnswer.points ?? 0}${t ? ` · ${t}` : ''}`,
          live: false,
        };
      }
      return { state: 'wrong', text: myAnswer.answered ? 'помилка' : 'час вийшов', live: false };
    }
    if (round.myChoiceId !== null) return { state: 'answered', text: 'прийнято ✓', live: false };
    return { state: 'idle', text: 'ваш хід', live: true };
  };

  const statusLeft = myStatus();
  const statusRight = oppStatus();
  const blitzFlash = battle.blitz?.last && battle.blitz.last.ageMs < 2400 ? battle.blitz.last : null;

  const myHp = opp ? Math.max(0, 5 - opp.score) : 5;
  const oppHp = me ? Math.max(0, 5 - me.score) : 5;

  return (
    <main
      aria-labelledby="battle-title"
      data-mode="classic"
      data-format={format}
      data-round={round.index + 1}
      className="duel-arena"
    >
      <div className="duel-stage">
        <header className="duel-top">
          <button
            type="button"
            className="duel-exit-btn"
            aria-label="Вийти з дуелі"
            onClick={() => setLeaving(true)}
          >
            <ArrowLeft size={17} />
          </button>
          <div className="duel-meta">
            <span className="duel-pill">
              {formatIcon(format)}
              {FORMAT_LABELS[format]}
            </span>
            {battle.topic && (
              <span className="duel-pill subtle">{DUEL_TOPIC_META[battle.topic].shortLabel}</span>
            )}
            {battle.settings && (
              <span className="duel-pill subtle">
                {isBot && <Bot size={13} aria-hidden="true" />}
                {PRACTICE_LABELS[battle.settings.kind]}
              </span>
            )}
            {!isBlitz && (
              <span className="duel-pill subtle font-mono">
                {round.index + 1} / {round.total}
              </span>
            )}
          </div>
          <span className="duel-timer" role="timer" data-low={lowTime}>
            <Clock3 size={16} aria-hidden="true" />
            {seconds === null ? '—' : `${seconds} с`}
          </span>
        </header>

        <div className="duel-bar" data-low={lowTime} aria-hidden="true">
          <div style={{ '--duel-time': `${timePct}%` } as CSSProperties} />
        </div>

        <section className="duel-board" aria-label="Рахунок дуелі">
          {me && (
            <div className="duel-seat" data-me="true">
              <div className="duel-name-row">
                <span className="duel-name">{me.name}</span>
                {me.streak >= 2 && (
                  <span className="duel-streak">
                    <Flame size={11} aria-hidden="true" />
                    {isBattle && me.streak % 3 === 2 ? '×2 удар' : `×${me.streak}`}
                  </span>
                )}
              </div>
              {isBattle ? (
                <div className="duel-hp" aria-label={`Життів: ${myHp} з 5`}>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <span key={n} className="duel-hp-seg" data-alive={n < myHp} />
                  ))}
                </div>
              ) : (
                <div className="duel-score-row">
                  <span className="duel-score" data-testid="my-score">
                    {me.score}
                  </span>
                </div>
              )}
              <span className="duel-status" data-state={statusLeft.state}>
                <span className={`duel-dot${statusLeft.live ? ' live' : ''}`} aria-hidden="true" />
                {statusLeft.text}
              </span>
            </div>
          )}

          <div className="duel-center" aria-hidden="true">
            <span className="duel-vs">{isBlitz ? '60 с' : isBattle ? '5 HP' : 'VS'}</span>
            {!isBlitz && !isBattle && (
              <div className="duel-pips">
                {Array.from({ length: Math.min(round.total, 12) }, (_, idx) => (
                  <span
                    key={idx}
                    className="duel-pip"
                    data-state={
                      idx < round.index ? 'done' : idx === round.index ? 'active' : 'pending'
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {opp && (
            <div className="duel-seat" data-align="right">
              <div className="duel-name-row">
                {opp.streak >= 2 && (
                  <span className="duel-streak">
                    <Flame size={11} aria-hidden="true" />
                    {opp.streak}
                  </span>
                )}
                <span className="duel-name">{opp.name}</span>
              </div>
              {isBattle ? (
                <div className="duel-hp" aria-label={`Життів суперника: ${oppHp} з 5`}>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <span key={n} className="duel-hp-seg" data-alive={n < oppHp} />
                  ))}
                </div>
              ) : (
                <div className="duel-score-row">
                  <span className="duel-score" data-testid="opponent-score">
                    {opp.score}
                  </span>
                </div>
              )}
              {statusRight && (
                <span className="duel-status" data-state={statusRight.state}>
                  {statusRight.text}
                  <span
                    className={`duel-dot${statusRight.live ? ' live' : ''}`}
                    aria-hidden="true"
                  />
                </span>
              )}
            </div>
          )}
        </section>

        <section className="duel-card">
          {blitzFlash && (
            <div
              className="duel-blitz-flash"
              data-correct={blitzFlash.correct}
              role="status"
              aria-live="polite"
            >
              {blitzFlash.correct ? <Check size={15} /> : <X size={15} />}
              {blitzFlash.correct ? (
                '+1 бал'
              ) : (
                <span>
                  Правильно: <BattleMath text={blitzFlash.expected} />
                </span>
              )}
            </div>
          )}

          <h1 id="battle-title" className="duel-stem" aria-live="polite">
            <BattleMath text={screen.stem ?? round.stem} />
          </h1>

          <div className="duel-choices">
            {screen.choices.map((choice, i) => (
              <button
                key={choice.id}
                type="button"
                className="duel-choice"
                data-testid="battle-choice"
                disabled={choice.disabled}
                data-state={CHOICE_STATE[choice.state]}
                aria-keyshortcuts={String(i + 1)}
                onClick={() => {
                  soundEngine.playClick();
                  soundEngine.haptic(8);
                  pick(i);
                }}
              >
                <span className="duel-key">{i + 1}</span>
                <span className="duel-choice-body">
                  <BattleMath text={choice.label} />
                  {choice.note && <small className="duel-choice-note">{choice.note}</small>}
                </span>
                {choice.state === 'correct' && <Check size={19} aria-hidden="true" />}
                {choice.state === 'wrong' && <X size={19} aria-hidden="true" />}
              </button>
            ))}
          </div>

          <footer className="duel-foot">
            <p role="status" data-error={Boolean(error)}>
              {error || screen.subtitle}
            </p>
            <span className="duel-hint-keys" aria-hidden="true">
              Клавіші 1–4
            </span>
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
          <section className="duel-exit-body">
            <h2 className="ui-heading text-xl">Завершити дуель?</h2>
            <p className="text-sm text-ink-2">
              {isBot
                ? 'Матч із ботом буде перервано.'
                : 'Якщо вийти зараз, дуель завершиться для обох гравців.'}
            </p>
            <button
              type="button"
              className="ui-btn ui-btn-primary w-full"
              onClick={() => setLeaving(false)}
            >
              Продовжити
            </button>
            {screen.canLeave && (
              <button
                type="button"
                className="ui-btn ui-btn-secondary w-full"
                onClick={() => actions.leaveRoom()}
              >
                {screen.leaveLabel}
              </button>
            )}
          </section>
        </Modal>
      )}
    </main>
  );
}
