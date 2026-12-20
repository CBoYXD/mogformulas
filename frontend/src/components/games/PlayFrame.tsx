import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Modal } from '../Modal';
import type { FormulaItem, ModeDifficulty, SrsMap } from '../../types/curriculum';
import type { GameMode, RecordAttempt } from '../../engine/games/engine';
import type { GameProgress, Reward } from '../../engine/games/rewards';

export interface Run {
  history?: SrsMap;
  level: ModeDifficulty;
  cards: FormulaItem[];
  seed: number;
  date: string;
  previous: GameProgress;
}

export interface RunProps extends Run {
  onRecord: RecordAttempt;
  grant: (reward: Reward) => void;
  onExit: () => void;
  onReplay: () => void;
}

export const TITLES: Record<GameMode, string> = {
  classic: 'Класика',
  blitz: 'Бліц',
  survival: 'Виживання',
  lab: 'Лабораторія',
  reactor: 'Реактор',
  treasure: 'Скарбничка',
  daily: 'Виклик дня',
};

export function PlayFrame({
  mode,
  children,
  running,
  onExit,
  stats,
  duel = false,
}: {
  mode: GameMode;
  children: ReactNode;
  running?: boolean;
  onExit: () => void;
  stats?: ReactNode;
  duel?: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const back = duel ? 'Меню дуелі' : 'До вибору режиму';
  const prompt = duel ? 'Завершити дуель?' : 'Завершити гру?';
  return (
    <section className="mg-play" data-mode={mode} aria-label={TITLES[mode]}>
      <header className="mg-topline">
        <div className="mg-inline">
          <button
            className="ui-icon-btn"
            type="button"
            title={back}
            aria-label={back}
            onClick={() => (running ? setConfirm(true) : onExit())}
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="ui-title">{TITLES[mode]}</h1>
        </div>
        {stats && <div className="mg-stats">{stats}</div>}
      </header>
      {children}
      {running && confirm && (
        <Modal label={prompt} onClose={() => setConfirm(false)} closeOnBackdrop>
          <section className="grid gap-4 p-5">
            <h2 className="ui-title text-xl">{prompt}</h2>
            <p className="text-ink-2">
              {duel
                ? 'Якщо вийти зараз, дуель завершиться для обох гравців. Час іде.'
                : mode === 'treasure'
                  ? 'Відповіді збережено. Монети нараховуються лише за завершену гру. Час іде.'
                  : 'Ваші відповіді збережено. Цю гру доведеться розпочати заново.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={() => setConfirm(false)}
              >
                Продовжити
              </button>
              <button type="button" className="ui-btn ui-btn-secondary" onClick={onExit}>
                {duel ? 'Вийти без рейтингу' : 'Вийти'}
              </button>
            </div>
          </section>
        </Modal>
      )}
    </section>
  );
}

export function GameActions({
  onExit,
  onReplay,
  replayLabel = 'Зіграти ще раз',
}: Pick<RunProps, 'onExit' | 'onReplay'> & { replayLabel?: string }) {
  return (
    <div className="mg-actions">
      <button type="button" className="ui-btn ui-btn-primary" onClick={onReplay}>
        <RotateCcw size={16} />
        {replayLabel}
      </button>
      <button type="button" className="ui-btn ui-btn-secondary" onClick={onExit}>
        Усі режими
      </button>
    </div>
  );
}

/** Target time is absolute, so timer throttling or a background tab cannot grant extra time. */
export function Timer({
  end,
  duration,
  onExpire,
}: {
  end: number;
  duration: number;
  onExpire: () => void;
}) {
  const [remaining, setRemaining] = useState(duration);
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      setRemaining(left);
      if (left === 0) {
        clearInterval(interval);
        onExpire();
      }
    };
    const interval = window.setInterval(tick, 100);
    tick();
    return () => clearInterval(interval);
  }, [end, onExpire]);
  return (
    <div className="mg-time" data-urgent={remaining < Math.min(6000, duration / 4)}>
      <progress aria-label="Залишок часу" value={remaining} max={duration} />
      <span role="timer">{Math.ceil(remaining / 1000)} с</span>
    </div>
  );
}
