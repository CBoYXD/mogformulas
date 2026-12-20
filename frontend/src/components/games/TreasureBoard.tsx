import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Clock3, Gem, RotateCcw, Trophy, X } from 'lucide-react';
import { TREASURE_GOAL } from '../../engine/games/treasure';
import type { GameProgress } from '../../engine/games/rewards';
import { soundEngine } from '../../services/sound';
import { Illustration } from './Illustrations';
import { PlayFrame } from './PlayFrame';
import { TreasureGem } from './TreasureGem';
import './games.css';
import './treasure.css';

function TreasureClock({ end }: { end: number }) {
  const secondsLeft = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(secondsLeft);
  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [end]);
  return (
    <span
      role="timer"
      aria-label="Час до кінця гри"
      className="vault-clock"
      data-low={seconds <= 10}
    >
      <Clock3 size={17} />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}

export function TreasureBoard({
  children,
  end,
  score,
  opponent,
  onExit,
}: {
  children: ReactNode;
  end: number;
  score: number;
  opponent?: { name: string; score: number; connected: boolean };
  onExit: () => void;
}) {
  return (
    <PlayFrame
      mode="treasure"
      running
      duel={!!opponent}
      onExit={onExit}
      stats={
        <>
          {!opponent && (
            <strong className="vault-total text-mark" aria-label={'Ваші бали · ' + score}>
              <Trophy size={17} />
              {score}
            </strong>
          )}
          <TreasureClock end={end} />
        </>
      }
    >
      {opponent && (
        <div className="vault-versus">
          <span>Ви</span>
          <strong>{score}</strong>
          <span aria-hidden="true">·</span>
          <strong>{opponent.score}</strong>
          <span title={opponent.name}>
            {opponent.name}
            {!opponent.connected && ' · офлайн'}
          </span>
        </div>
      )}
      {children}
    </PlayFrame>
  );
}

type Choice = {
  id: string;
  content: ReactNode;
  disabled: boolean;
  state: 'idle' | 'correct' | 'wrong' | 'other' | 'picked';
};

interface QuestionProps {
  gear: Pick<GameProgress, 'skin' | 'badge'>;
  index: number;
  title: ReactNode;
  conditions?: ReactNode;
  progress: number;
  retry: boolean;
  score: number;
  waves: number;
  options: Choice[];
  pick: (index: number) => void;
  online?: boolean;
}

/** Solo and online use the same controls. The caller decides which answers have been revealed. */
export function TreasureQuestion({
  gear,
  index,
  title,
  conditions,
  progress,
  retry,
  score,
  waves,
  options,
  pick,
  online,
}: QuestionProps) {
  const chest = useRef<HTMLDivElement>(null);
  const solution = options.findIndex((option) => option.state === 'correct');
  const missed = options.some((option) => option.state === 'wrong');
  const hit = solution !== -1 && !missed;
  useEffect(() => {
    if (hit) soundEngine.playCorrect('treasure', progress);
    if (missed) soundEngine.playWrong('treasure');
  }, [hit, missed, progress]);
  return (
    <section className="vault-question" aria-labelledby="vault-prompt">
      <div className="vault-banner">
        <div className="vault-chest" ref={chest}>
          <Illustration
            mode="treasure"
            skin={gear.skin}
            badge={gear.badge}
            fullness={Math.min(1, score / 800 + progress * 0.1)}
          />
        </div>
        <div
          className="vault-charge"
          aria-label={'До збору · ' + progress + ' із ' + TREASURE_GOAL}
        >
          <span>До збору</span>
          <div aria-hidden="true">
            {Array.from({ length: TREASURE_GOAL }, (_, i) => (
              <Gem key={i} size={29} strokeWidth={1.8} data-lit={i < progress} />
            ))}
            <strong>
              {progress} / {TREASURE_GOAL}
            </strong>
          </div>
        </div>
        <div className="vault-waves">
          Зборів <b>{waves}</b>
        </div>
      </div>
      <div className="vault-prompt">
        <div className="vault-number">
          Завдання {index + 1}
          {retry && (
            <span>
              <RotateCcw size={14} />
              Ще одна спроба
            </span>
          )}
        </div>
        <h2 className="ui-title" id="vault-prompt" aria-live="polite">
          {title}
        </h2>
        {conditions && <div className="mg-condition">{conditions}</div>}
      </div>
      <div className="mg-options vault-options">
        {options.map(({ id, state, disabled, content }, i) => (
          <button
            type="button"
            key={id}
            data-state={state}
            data-slot={i + 1}
            data-testid={online ? 'battle-choice' : undefined}
            aria-keyshortcuts={String(i + 1)}
            disabled={disabled}
            onClick={() => pick(i)}
          >
            <TreasureGem number={i + 1} chest={hit && state === 'correct' ? chest : undefined} />
            <span className="vault-answer">{content}</span>
            {state === 'correct' && (
              <span className="vault-mark">
                <Check size={19} /> <span className="sr-only">Правильна відповідь</span>
              </span>
            )}
            {state === 'wrong' && (
              <span className="vault-mark">
                <X size={19} /> <span className="sr-only">Ваш вибір</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <p
        role="status"
        className="vault-hint"
        data-state={missed ? 'wrong' : hit ? 'correct' : undefined}
      >
        {missed
          ? 'Правильна відповідь — ' + (solution + 1) + '. Кристали залишаються.'
          : hit
            ? progress === TREASURE_GOAL
              ? 'Скриню відкрито! Ловіть скарби.'
              : 'Правильно! +1 кристал'
            : 'Оберіть відповідь або натисніть 1–4'}
      </p>
    </section>
  );
}
