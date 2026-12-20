import { useMemo, useState } from 'react';
import { ArrowRight, Lightbulb, Minus, Plus, Power, Thermometer } from 'lucide-react';
import { soundEngine } from '../../services/sound';
import { GameActions, PlayFrame, type RunProps } from './PlayFrame';
import { Illustration } from './Illustrations';
import { HEAT, MODULE_COUNT, reactorTask, reactorTemp } from '../../engine/games/reactorTasks';

export function Reactor({ seed, level, onRecord, grant, onExit, onReplay }: RunProps) {
  const [module, setModule] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [heat, setHeat] = useState(20);
  const [answer, setAnswer] = useState('0');
  const [outcome, setOutcome] = useState<boolean>();
  const [start, setStart] = useState(() => Date.now());
  const [hint, setHint] = useState(false);
  const task = useMemo(
    () => reactorTask(seed, level, module, attempt),
    [seed, level, module, attempt],
  );
  const solved = module + (outcome ? 1 : 0);
  const done = heat === 100 || solved === MODULE_COUNT;
  const feedback = outcome !== undefined;
  const value = Number(answer);
  const valid =
    answer.trim().length > 0 && Number.isInteger(value) && value >= 0 && value <= task.max;
  function shift(delta: number) {
    setAnswer(String(Math.min(task.max, Math.max(0, (valid ? value : 0) + delta))));
  }
  function submit() {
    if (feedback || !valid) return;
    const hit = value === task.answer;
    setOutcome(hit);
    setHeat((h) => reactorTemp(h, hit, level));
    if (hit) {
      soundEngine.playCorrect('classic', module + 1);
      grant({ type: 'record', game: 'reactor', score: solved + 1 });
    } else soundEngine.playWrong('classic');
    onRecord(
      task.formulaId,
      hit,
      Date.now() - start,
      String(value),
      String(task.answer),
      task.question + ' В одиницях «' + task.unit + '».',
      'calculation',
      task.explanation,
    );
  }
  function advance() {
    if (outcome) setModule((m) => m + 1);
    setAttempt((n) => n + 1);
    setAnswer('0');
    setHint(false);
    setStart(Date.now());
    setOutcome(undefined);
  }
  return (
    <PlayFrame
      mode="reactor"
      running={!done}
      onExit={onExit}
      stats={
        <span>
          Стабілізовано{' '}
          <strong>
            {solved} / {MODULE_COUNT}
          </strong>
        </span>
      }
    >
      <div className="mg-station">
        <div className="mg-reactor-panel">
          <div className="mg-poster">
            <Illustration mode="reactor" heat={heat} />
          </div>
          <div className="mg-heat" data-warm={heat >= 75}>
            <span className="mg-inline">
              <Thermometer size={18} />
              {heat} °C
            </span>
            <progress aria-label="Температура реактора" value={heat} max={100} />
          </div>
          <div className="mg-modules">
            {Array.from({ length: MODULE_COUNT }, (_, i) => (
              <span key={i} data-state={i < solved ? 'ok' : i === solved ? 'current' : 'off'}>
                {i + 1}
              </span>
            ))}
          </div>
          <p>
            За помилку +{HEAT[level]} °C. Стабілізація знижує температуру на 10 °C до межі 20 °C.
          </p>
        </div>
        <div className="mg-controls">
          <div className="mg-question-label">Модуль {module + 1}</div>
          <h2 className="ui-title">
            {done ? (heat === 100 ? 'Аварійне вимкнення' : 'Реактор стабілізовано') : task.title}
          </h2>
          <p>{task.question}</p>
          {!feedback && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className="mg-adjust">
                <button
                  type="button"
                  className="ui-icon-btn"
                  onClick={() => shift(-1)}
                  disabled={value <= 0}
                  aria-label="Зменшити на один"
                >
                  <Minus size={18} />
                </button>
                <label>
                  <input
                    aria-label={'Показник у ' + task.unit}
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={0}
                    max={task.max}
                    value={answer}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setAnswer(e.target.value)}
                    required
                  />
                  {task.unit}
                </label>
                <button
                  type="button"
                  className="ui-icon-btn"
                  onClick={() => shift(1)}
                  disabled={value >= task.max}
                  aria-label="Збільшити на один"
                >
                  <Plus size={18} />
                </button>
              </div>
              <input
                aria-label="Регулятор модуля"
                type="range"
                min={0}
                max={task.max}
                value={valid ? value : 0}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <div className="mg-topline">
                <span>0</span>
                <span>{task.max}</span>
              </div>
              <button
                type="button"
                className="ui-link"
                onClick={() => setHint((v) => !v)}
                aria-expanded={hint}
              >
                <Lightbulb size={16} />
                {hint ? task.formula : 'Підказка'}
              </button>
              <button type="submit" className="ui-btn ui-btn-gold" disabled={!valid}>
                <Power size={16} />
                Застосувати
              </button>
            </form>
          )}
          {feedback && (
            <div className="mg-feedback" role="status" data-hit={outcome}>
              <strong>
                {outcome ? 'Модуль стабілізовано' : 'Хибне значення'} · {value} {task.unit}
              </strong>
              <p>{task.formula}</p>
              <p>{task.explanation}</p>
              {!done && (
                <button type="button" className="ui-btn ui-btn-primary" onClick={advance}>
                  {outcome ? 'Наступний модуль' : 'Повторити з іншими даними'}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          )}
          {done && <GameActions onExit={onExit} onReplay={onReplay} />}
        </div>
      </div>
    </PlayFrame>
  );
}
