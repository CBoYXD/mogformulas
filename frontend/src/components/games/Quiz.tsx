import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Copy, Heart, ShieldCheck, Snowflake, Trophy, X, Zap } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import { useGameHotkeys } from '../useGameHotkeys';
import { soundEngine } from '../../services/sound';
import {
  BLITZ_MS,
  answerExplanation,
  points,
  quizCard,
  shareDaily,
  scoreLabel,
  survivalMs,
  upgrades,
  type QuizMode,
  type Upgrade,
} from '../../engine/games/engine';
import { GameActions, PlayFrame, Timer, type RunProps } from './PlayFrame';
import { DAILY_LENGTH, type DailyResult } from '../../engine/games/rewards';

type Phase = 'question' | 'feedback' | 'upgrade' | 'done';

interface Miss {
  title: string;
  expected: string;
  answer: string | undefined;
  explanation: string;
}

export function ShareResult({ result }: { result: DailyResult }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'fallback'>('no');
  const text = shareDaily(result);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('fallback');
    }
  }
  return (
    <div className="mg-share">
      <button type="button" className="ui-btn ui-btn-secondary" onClick={copy}>
        <Copy size={16} />
        {copied === 'yes' ? 'Скопійовано' : 'Скопіювати результат'}
      </button>
      {copied === 'fallback' && (
        <textarea
          aria-label="Текст для копіювання"
          rows={4}
          readOnly
          value={text}
          onClick={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
}

export function Quiz({
  mode,
  cards,
  history,
  level,
  date,
  seed,
  onRecord,
  grant,
  previous,
  onExit,
  onReplay,
}: RunProps & { mode: Exclude<QuizMode, 'treasure'> }) {
  const [phase, setPhase] = useState<Phase>('question');
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<Miss[]>([]);
  const [upgrade, setUpgrade] = useState<Upgrade>();
  const [selected, setSelected] = useState<string>();
  const [marks, setMarks] = useState<boolean[]>([]);
  const [started] = useState(() => Date.now());
  const [questionAt, setQuestionAt] = useState(started);
  const answerLock = useRef(false);
  const explanation = useRef<HTMLElement>(null);
  const card = useMemo(
    () => quizCard(cards, seed, index, mode, upgrade === 'half', undefined, history),
    [cards, seed, index, mode, upgrade, history],
  );
  const blitz = mode === 'blitz';
  const survival = mode === 'survival';
  const daily = mode === 'daily';
  const total = daily ? DAILY_LENGTH : Infinity;
  const final = index + 1 === total || (survival && lives === 0);
  const boss = survival && index % 10 === 9;
  const duration = blitz
    ? BLITZ_MS
    : survival && upgrade !== 'freeze'
      ? survivalMs(level, index)
      : 0;
  const end = (blitz ? started : questionAt) + duration;
  const feedback = phase === 'feedback';
  const correct = selected === card.correct;
  const firstDaily = previous.daily?.date === date ? previous.daily : undefined;

  function answer(option?: string) {
    if (phase !== 'question' || answerLock.current) return;
    answerLock.current = true;
    const now = Date.now();
    if (duration && now >= end) {
      if (blitz) {
        setPhase('done');
        return;
      }
      option = undefined;
    }
    const hit = option === card.correct;
    const detail = answerExplanation(card, option);
    const next = hit ? streak + 1 : 0;
    const gained = points(mode, next, index, upgrade === 'double');
    setScore((s) => s + gained);
    setStreak(next);
    setBestStreak(Math.max(next, bestStreak));
    setSelected(option);
    setPhase('feedback');
    if (hit) {
      setCorrectCount((n) => n + 1);
      if (!daily) grant({ type: 'record', game: mode, score: score + gained });
      soundEngine.playCorrect('classic', next);
    } else {
      if (survival) setLives((n) => n - 1);
      setMistakes((prev) => [
        ...prev,
        {
          title: card.title,
          expected: card.formula.latex,
          answer: option && card.premise ? card.premise + ' ' + option : option,
          explanation: detail,
        },
      ]);
      soundEngine.playWrong('classic');
    }
    if (daily) {
      const results = [...marks, hit];
      setMarks(results);
      if (results.length === DAILY_LENGTH) grant({ type: 'daily', date, marks: results });
    }
    onRecord(
      card.formula.id,
      hit,
      Math.max(0, now - questionAt),
      option ?? 'Час вичерпано',
      card.correct,
      card.title,
      'game',
      detail,
      card.premise ? card.premise + '\\;?' : undefined,
    );
  }
  const nextTask = useCallback(
    (power?: Upgrade) => {
      if (power === 'life') setLives((n) => Math.min(n + 1, 3));
      setUpgrade(power);
      setSelected(undefined);
      setQuestionAt(Date.now());
      setPhase('question');
      setIndex((i) => i + 1);
      answerLock.current = false;
      if (survival && (index + 1) % 10 === 9) soundEngine.playBossStart();
    },
    [survival, index],
  );
  function proceed() {
    if (!feedback) return;
    if (final) setPhase('done');
    else if (survival && index % 5 === 4) setPhase('upgrade');
    else nextTask();
  }
  useEffect(() => {
    if (blitz) return;
    if (phase === 'question' && index > 0) window.scrollTo(0, 0);
    if (feedback) {
      const timer = window.setTimeout(() => {
        const panel = explanation.current;
        if (panel && panel.getBoundingClientRect().bottom > window.innerHeight)
          panel.scrollIntoView({ block: 'nearest' });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [blitz, phase, index, feedback]);
  useEffect(() => {
    if (!feedback || !blitz) return;
    const task = window.setTimeout(
      () => {
        if (Date.now() >= end) setPhase('done');
        else nextTask();
      },
      correct ? 330 : 750,
    );
    return () => clearTimeout(task);
  }, [feedback, blitz, end, correct, nextTask]);

  useGameHotkeys((e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (phase === 'question' && /^[1-4]$/.test(e.key)) {
      const option = card.options[Number(e.key) - 1];
      if (option !== undefined) {
        e.preventDefault();
        answer(option);
      }
    }
    if (feedback && !blitz && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      proceed();
    }
  });

  const label = final
    ? 'До результатів'
    : survival && index % 5 === 4
      ? 'Вибрати підсилення'
      : 'Далі';
  const stats = (
    <>
      {survival && (
        <span className="mg-lives" role="img" aria-label={'Життів — ' + lives}>
          {[0, 1, 2].map((i) => (
            <Heart size={18} key={i} fill={i < lives ? 'currentColor' : 'none'} />
          ))}
        </span>
      )}
      {blitz && <span>×{(points(mode, streak + 1, index) / 100).toLocaleString('uk-UA')}</span>}
      {(blitz || survival) && (
        <span>
          Серія <strong>{streak}</strong>
        </span>
      )}
      <strong className="mg-inline text-mark">
        {daily ? <ShieldCheck size={17} /> : <Trophy size={17} />}
        {score}
      </strong>
    </>
  );
  return (
    <PlayFrame
      mode={mode}
      onExit={onExit}
      running={phase !== 'done'}
      stats={phase !== 'done' && stats}
    >
      {phase === 'done' ? (
        <div className="mg-results">
          <Trophy size={36} className="text-mark" />
          <h2 className="ui-title">
            {daily ? 'Виклик завершено' : survival ? 'Життя вичерпано' : 'Час вийшов'}
          </h2>
          <p className="mg-result-value">
            {daily ? score + ' / ' + DAILY_LENGTH : scoreLabel(mode, score)}
          </p>
          {!daily && previous[mode] < score && (
            <span className="mg-inline text-good">
              <Trophy size={15} />
              Новий рекорд
            </span>
          )}
          <p>
            Правильних відповідей — {correctCount} з {correctCount + mistakes.length} · Найкраща
            серія — {bestStreak}
          </p>
          {daily && (
            <>
              <p className="mg-marks">
                {marks.map((m, i) => (
                  <span key={i} data-hit={m}>
                    {m ? '✓' : '×'}
                  </span>
                ))}
              </p>
              {firstDaily && (
                <p>
                  Повторна гра. Ваш перший результат — {firstDaily.correct} / {DAILY_LENGTH}.
                </p>
              )}
              <ShareResult result={firstDaily ?? { date, correct: score, marks }} />
            </>
          )}
          <GameActions onReplay={onReplay} onExit={onExit} />
          {mistakes.length > 0 && (
            <section className="mg-misses">
              <h3 className="ui-heading">Розбір помилок</h3>
              {mistakes.map((m, i) => (
                <details key={i} className="ui-panel">
                  <summary>{m.title}</summary>
                  {m.answer ? (
                    <div className="text-bad">
                      Ваш вибір
                      <FitFormula latex={m.answer} displayMode />
                    </div>
                  ) : (
                    <p>Час вичерпано</p>
                  )}
                  <div className="text-good">
                    Правильно
                    <FitFormula latex={m.expected} displayMode />
                  </div>
                  <p>{m.explanation}</p>
                </details>
              ))}
            </section>
          )}
        </div>
      ) : phase === 'upgrade' ? (
        <section className="mg-upgrades">
          <Zap size={28} className="text-mark" />
          <h2 className="ui-title">Оберіть підсилення</h2>
          <p>Завдань пройдено — {index + 1}. Попереду новий рівень.</p>
          <div>
            {(Object.keys(upgrades) as Upgrade[]).map((power) => {
              const Icon = { life: Heart, half: X, freeze: Snowflake, double: Zap }[power];
              return (
                <button
                  key={power}
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  disabled={power === 'life' && lives >= 3}
                  onClick={() => nextTask(power)}
                >
                  <Icon size={22} />
                  {upgrades[power]}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          {!!duration && (!feedback || blitz) && (
            <Timer
              key={end}
              duration={duration}
              end={end}
              onExpire={() => (blitz ? setPhase('done') : answer())}
            />
          )}
          <section className="mg-question">
            <div className="mg-question-label">
              {boss
                ? 'Випробування ×3'
                : 'Завдання ' + (index + 1) + (Number.isFinite(total) ? ' / ' + total : '')}
              {upgrade === 'freeze' && ' · Без таймера'}
              {upgrade === 'double' && ' · Подвійні бали'}
            </div>
            <h2 aria-live="polite" className="ui-title">
              {card.title}
            </h2>
            {card.conditions && (
              <div className="mg-condition">
                <FitFormula latex={card.conditions} />
              </div>
            )}
            {card.premise ? (
              <div className="mg-premise">
                <FitFormula latex={card.premise + '\\;?'} displayMode />
              </div>
            ) : (
              <p>Оберіть потрібну формулу</p>
            )}
            <div className="mg-options">
              {card.options.map((option, i) => (
                <button
                  type="button"
                  key={index + '-' + i}
                  data-slot={i + 1}
                  aria-keyshortcuts={String(i + 1)}
                  disabled={feedback}
                  onClick={() => answer(option)}
                  data-state={
                    feedback
                      ? option === card.correct
                        ? 'correct'
                        : option === selected
                          ? 'wrong'
                          : 'other'
                      : undefined
                  }
                >
                  <kbd>{i + 1}</kbd>
                  <FitFormula latex={option} displayMode />
                  {feedback && option === selected && <span className="sr-only">Ваш вибір</span>}
                  {feedback && option === card.correct && (
                    <span className="sr-only">Правильна відповідь</span>
                  )}
                </button>
              ))}
            </div>
          </section>
          {feedback ? (
            <section ref={explanation} role="status" className="mg-feedback" data-hit={correct}>
              <div className="mg-topline">
                <strong>
                  {correct
                    ? 'Правильно! +' + points(mode, streak, index, upgrade === 'double')
                    : selected === undefined
                      ? 'Час вичерпано'
                      : 'Помилка'}
                </strong>
                {!blitz && (
                  <button type="button" className="ui-btn ui-btn-primary" onClick={proceed}>
                    {label}
                    <ArrowRight size={16} />
                  </button>
                )}
              </div>
              {!blitz && (
                <>
                  <FitFormula latex={card.formula.latex} displayMode />
                  <p>{answerExplanation(card, selected)}</p>
                </>
              )}
            </section>
          ) : (
            <div className="mg-key-hint">
              Оберіть відповідь або натисніть 1–{card.options.length}
            </div>
          )}
        </>
      )}
    </PlayFrame>
  );
}
