import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Lightbulb, Play, Minus, Plus } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import { soundEngine } from '../../services/sound';
import { PlayFrame, type RunProps } from './PlayFrame';
import {
  LABS,
  experiment,
  flight,
  format,
  gravity,
  isTarget,
  period,
  rad,
  readingText,
  refraction,
  type Experiment,
} from '../../engine/games/experiments';

// Defined for both themes in games.css, next to the .mg-device rules.
const coin = 'var(--lab-target)',
  sky = 'var(--lab-setup)',
  mint = 'var(--lab-result)';

type VisualProps = { value: number; parameter: number; target: number; progress: number };

function Trajectory({ value, parameter: v, target, progress }: VisualProps) {
  const ball = flight(v, value);
  const scale = (420 * gravity) / (v * v);
  const end = progress < 0 ? 0 : progress * ball.duration;
  const [x, y] = ball.point(end);
  const mark = flight(v, target).range * scale;
  const full = progress === 1;
  return (
    <g transform="translate(44 268)">
      <path d="M-34 0H462" stroke="#5c789c" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={'translate(' + i * 105 + ' 0)'}>
          <path d="M0 0V9" stroke="#aac4e4" />
          <text y="31" textAnchor="middle">
            {format(((i / 4) * v * v) / gravity, 1)} м
          </text>
        </g>
      ))}
      <g transform={'translate(' + mark + ' 0)'}>
        <path d="M0 -42V0" stroke={coin} strokeWidth="2" />
        <path d="M0 -42l25 10-25 10Z" fill={coin} />
        <ellipse rx="8" ry="3" fill={coin} />
      </g>
      <g transform={'rotate(' + -value + ')'}>
        <path d="M0 0H96" stroke={sky} strokeOpacity=".5" strokeDasharray="6 6" strokeWidth="2" />
        <rect x="-3" y="-9" width="40" height="18" rx="5" fill="#8496be" />
        <rect x="24" y="-10" width="10" height="20" rx="2" fill="#d7e5fc" />
      </g>
      <circle cy="-2" r="14" fill="#223752" stroke="#acbdcc" strokeWidth="4" />
      <text x="35" y="-70">
        {value}°
      </text>
      {progress >= 0 && (
        <>
          <path
            d={
              'M0 0 Q' +
              (scale * x) / 2 +
              ' ' +
              (-scale * end * v * Math.sin(rad(value))) / 2 +
              ' ' +
              scale * x +
              ' ' +
              -scale * y
            }
            fill="none"
            stroke={sky}
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <circle
            cx={x * scale}
            cy={-y * scale}
            r="7"
            fill={mint}
            stroke="#defef4"
            strokeWidth="2"
          />
          {full && <circle cx={x * scale} r="13" fill="none" stroke={mint} />}
        </>
      )}
    </g>
  );
}

function Swing({ value, progress }: VisualProps) {
  const length = 1.1 * value;
  const radius = Math.min(15, length * 0.55);
  const angle = 8 * Math.cos(Math.max(progress, 0) * 2 * Math.PI);
  return (
    <g transform="translate(210 48)">
      <rect x="-125" y="-12" width="250" height="12" fill="#467395" rx="5" />
      <path d="M0 0V244" stroke="#8d9cb7" strokeDasharray="5 5" />
      <g transform={'rotate(' + angle + ')'}>
        <path d={'M0 0V' + length} stroke={sky} strokeWidth="3" />
        <circle cy={length} r={radius} fill={coin} stroke="#ffe7a6" strokeWidth="2" />
        <circle cy={length - radius / 3} cx={-radius / 3} r={radius / 4} fill="#fff7e7" />
      </g>
      <circle r="5" fill="#c8d4f7" />
      <path d={'M100 0h16m-8 0v' + length + 'm-8 0h16'} stroke={mint} fill="none" />
      <text x="128" y={length / 2 + 6}>
        {value} см
      </text>
      <text x="-150" y="80">
        ±8°
      </text>
      {progress >= 0 && (
        <text x="-150" y="120">
          {format(progress * period(value), 3)} с
        </text>
      )}
    </g>
  );
}

function Laser({ value, parameter: n, target, progress }: VisualProps) {
  const incident = rad(value),
    outgoing = rad(refraction(n, value)),
    desired = rad(refraction(n, target));
  const px = -145 * Math.sin(incident),
    py = -145 * Math.cos(incident);
  const tx = 145 * Math.sin(outgoing),
    ty = 145 * Math.cos(outgoing);
  return (
    <g transform="translate(260 160)">
      <rect x="-260" width="520" height="160" fill="#1685ba" opacity=".16" />
      <path d="M-260 0H260" stroke={sky} strokeWidth="2" />
      <path d="M0 -158V158" stroke="#a9c4e4" strokeDasharray="6 6" />
      <path
        d={'M0 0L' + 145 * Math.sin(desired) + ' ' + 145 * Math.cos(desired)}
        stroke={coin}
        strokeWidth="2.5"
        strokeDasharray="6 4"
      />
      <path d={'M' + px + ' ' + py + 'L0 0'} stroke={mint} strokeWidth="2" />
      <circle cx={px} cy={py} r="8" fill={mint} />
      {progress >= 0 && (
        <path d={'M0 0L' + tx * progress + ' ' + ty * progress} stroke={mint} strokeWidth="4" />
      )}
      <circle r="5" fill="#fff" />
      <text x="34" y="-76">
        α = {value}°
      </text>
      <text x="-226" y="-86">
        n₁ = 1
      </text>
      <text x="-226" y="86">
        n₂ = {format(n)}
      </text>
      <path
        d={'M' + 145 * Math.sin(desired) + ' ' + 145 * Math.cos(desired) + 'H140'}
        stroke={coin}
        strokeDasharray="4 4"
      />
      <circle
        cx={145 * Math.sin(desired)}
        cy={145 * Math.cos(desired)}
        r="5.5"
        fill="none"
        stroke={coin}
        strokeWidth="2"
      />
      <text x="150" y={145 * Math.cos(desired) + 5} style={{ fill: coin }}>
        Ціль
      </text>
    </g>
  );
}

function Cylinder({ value, parameter: r, target, progress }: VisualProps) {
  const w = r * 10;
  const height = value * 10 * (progress < 0 ? 0 : progress);
  return (
    <g transform="translate(240 264)">
      <ellipse cy="0" rx={w} ry={w * 0.33} stroke={sky} strokeWidth="2" fill="#233f63" />
      <path
        d={'M-' + w + ' 0v-200H' + w + 'V0'}
        fill="#8bc1ed"
        fillOpacity=".12"
        stroke={sky}
        strokeWidth="2"
      />
      <ellipse cy="-200" rx={w} ry={w * 0.33} stroke={sky} strokeWidth="2" fill="#203b5d" />
      <path d={'M0 -200h' + w} stroke="#fff" strokeWidth="2" />
      <text x="0" y="-235" textAnchor="middle">
        R = {r} см
      </text>
      {progress >= 0 && (
        <>
          <path
            d={
              'M-' +
              w +
              ' 0a' +
              w +
              ' ' +
              w * 0.33 +
              ' 0 0 0 ' +
              2 * w +
              ' 0v-' +
              height +
              'H-' +
              w +
              'Z'
            }
            fill="#28bdeb"
            opacity=".5"
          />
          <ellipse cy={-height} rx={w} ry={w * 0.33} fill="#7cd1ff" opacity=".9" />
        </>
      )}
      <ellipse
        cy={-10 * target}
        rx={w}
        ry={w * 0.33}
        fill="none"
        stroke={coin}
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <path
        d={'M' + (-w - 55) + ' ' + -value * 10 + 'h' + (2 * w + 110)}
        stroke={mint}
        strokeWidth="2"
      />
      <text x={w + 65} y={-value * 10 + 5}>
        {value} см
      </text>
      <text x={-w - 15} y={-target * 10 - 8} style={{ fill: coin }} textAnchor="end">
        Ціль
      </text>
    </g>
  );
}

function UnitCircle({ value, target, progress, factor }: VisualProps & { factor: 0.5 | 2 }) {
  const r = 119;
  const a = rad(value),
    b = a * (1 + (factor - 1) * Math.max(0, progress));
  const x = r * Math.cos(b),
    y = -r * Math.sin(b),
    tx = r * Math.cos(factor * rad(target));
  return (
    <g transform="translate(260 158)">
      <path d="M0 -119a119 119 0 0 0 0 238Z" fill="#ff7298" opacity=".1" />
      <path d="M0 -119a119 119 0 0 1 0 238Z" fill={mint} opacity=".1" />
      <circle r={r} fill="#3d75c3" fillOpacity=".1" stroke="#9bb8da" strokeWidth="2" />
      <path d="M-204 0H204M0 -140V140" stroke="#9bb8da" strokeDasharray="4 4" />
      <path d={'M' + tx + ' -119V119'} stroke={coin} strokeWidth="2" strokeDasharray="5 5" />
      <path d={'M0 0L' + r * Math.cos(a) + ' ' + -r * Math.sin(a)} stroke={sky} strokeWidth="3" />
      <circle cx={r * Math.cos(a)} cy={-r * Math.sin(a)} r="6" fill={sky} />
      {progress >= 0 && (
        <>
          <path d={'M0 0L' + x + ' ' + y} stroke={mint} strokeWidth="3" />
          <path d={'M' + x + ' ' + y + 'V0'} stroke={mint} strokeWidth="2" strokeDasharray="4 3" />
          <path d={'M0 0H' + x} stroke={mint} strokeWidth="5" strokeLinecap="round" />
          <circle cx={x} cy={y} r="6" fill={mint} />
        </>
      )}
      <circle r="3.5" fill="#eff6ff" />
      <text x="-240" y="-128" style={{ fill: sky }}>
        α = {value}°
      </text>
      <text x="8" y="-132">
        y
      </text>
      <text x="168" y="22">
        x
      </text>
      <text x="-150" y="22">
        −1
      </text>
      <text x="129" y="22">
        1
      </text>
      {progress === 1 && (
        <text x="240" y="-128" textAnchor="end" style={{ fill: mint }}>
          {factor === 2 ? '2α' : 'α/2'} = {format(value * factor, 1)}°
        </text>
      )}
      <text x={tx} y="150" textAnchor="middle" style={{ fill: coin }}>
        Ціль
      </text>
    </g>
  );
}

const VISUALS = {
  range: Trajectory,
  pendulum: Swing,
  optics: Laser,
  cylinder: Cylinder,
  double: (props: VisualProps) => <UnitCircle {...props} factor={2} />,
  half: (props: VisualProps) => <UnitCircle {...props} factor={0.5} />,
};

function ExperimentView({
  which,
  index,
  seed,
  submit,
  next,
}: {
  which: Experiment;
  index: number;
  seed: number;
  submit: RunProps['onRecord'];
  next: () => void;
}) {
  const task = useMemo(() => experiment(which, seed, index), [which, seed, index]);
  const [min, max] = task.limits;
  const [value, setValue] = useState(min);
  const [start] = useState(() => Date.now());
  const [launch, setLaunch] = useState<number | null>(null);
  const [progress, setProgress] = useState(-1);
  const [attempts, setAttempts] = useState(0);
  const [hint, setHint] = useState(false);
  const hit = isTarget(task, value);
  const ready = progress === 1;
  const busy = launch !== null && !ready;
  const solved = ready && hit;
  const Visual = VISUALS[which];
  const target = readingText(task, task.target);
  const answer = readingText(task, value);
  const prompt =
    task.prompt +
    ' ' +
    task.result +
    ' — ' +
    target +
    '. ' +
    task.control +
    ' (' +
    task.unit +
    ')?';
  const duration =
    which === 'range'
      ? flight(task.parameter, value).duration * 1000
      : which === 'pendulum'
        ? 1000 * period(value)
        : 800;
  useEffect(() => {
    if (launch === null) return;
    let frame = 0;
    function update(time: number) {
      const ratio = Math.min(1, Math.max(0, (time - (launch ?? 0)) / duration));
      setProgress(ratio);
      if (ratio < 1) frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [duration, launch]);
  useEffect(() => {
    if (ready) {
      if (hit) soundEngine.playCorrect('classic', 1);
      else soundEngine.playWrong('classic');
    }
  }, [ready, hit]);
  function adjust(position: number) {
    setValue(position);
    setLaunch(null);
    setProgress(-1);
  }
  function test() {
    if (busy || solved) return;
    if (!attempts) {
      submit(
        task.formulaId,
        hit,
        Date.now() - start,
        String(value),
        String(hit ? value : task.target),
        prompt,
        'calculation',
        task.hint + ' Один із розв’язків — ' + task.target + ' ' + task.unit + '.',
      );
    }
    setAttempts((n) => n + 1);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setProgress(1);
    else {
      setProgress(0);
      setLaunch(performance.now());
    }
  }
  return (
    <>
      <div className="mg-experiment">
        <div className="mg-device">
          <div className="mg-topline">
            <span>Ціль</span>
            <strong>{target}</strong>
          </div>
          <svg
            viewBox="0 0 520 320"
            role="img"
            aria-label={LABS[which] + '. ' + task.control + ' — ' + value + ' ' + task.unit}
          >
            <Visual
              value={value}
              target={task.target}
              parameter={task.parameter}
              progress={progress}
            />
          </svg>
          <div className="mg-topline">
            <span>{task.result}</span>
            <strong>{ready ? answer : '—'}</strong>
          </div>
        </div>
        <div className="mg-controls">
          <h2 className="ui-title">{LABS[which]}</h2>
          <p>{task.prompt}</p>
          <FitFormula latex={task.formula} displayMode />
          <div>
            <span className="mg-topline">
              {task.control}
              <strong>
                {value} {task.unit}
              </strong>
            </span>
            <div className="mg-lab-adjust">
              <button
                type="button"
                className="ui-icon-btn"
                disabled={busy || solved || value === min}
                aria-label="Зменшити на один"
                onClick={() => adjust(value - 1)}
              >
                <Minus size={16} />
              </button>
              <input
                type="range"
                disabled={busy || solved}
                value={value}
                min={min}
                max={max}
                aria-label={task.control}
                onChange={(e) => adjust(Number(e.target.value))}
              />
              <button
                type="button"
                className="ui-icon-btn"
                disabled={busy || solved || value === max}
                aria-label="Збільшити на один"
                onClick={() => adjust(value + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          {!solved && (
            <button type="button" className="ui-btn ui-btn-gold" onClick={test} disabled={busy}>
              <Play size={17} />
              {busy ? 'Триває дослід…' : task.action}
            </button>
          )}
          {ready && (
            <div className="mg-feedback" role="status" data-hit={hit}>
              <strong>
                {hit ? 'Ціль досягнуто!' : 'Отримано ' + answer + '. Ціль — ' + target + '.'}
              </strong>
              {(which === 'half' || which === 'double') && (
                <p>
                  {which === 'half' ? 'α/2 = ' + format(value / 2, 1) : '2α = ' + value * 2}°.{' '}
                  {answer === '0'
                    ? 'Точка на осі y, тому косинус дорівнює нулю.'
                    : task.reading(value) < 0
                      ? 'Точка ліворуч від осі y, тому косинус від’ємний.'
                      : 'Точка праворуч від осі y, тому косинус додатний.'}
                </p>
              )}
              {!hit && <p>Змініть параметр і спробуйте ще раз.</p>}
            </div>
          )}
          <button
            type="button"
            aria-expanded={hint}
            className="ui-link"
            onClick={() => setHint((v) => !v)}
          >
            <Lightbulb size={16} />
            {hint ? 'Сховати підказку' : 'Як розрахувати?'}
          </button>
          {hint && <p>{task.hint}</p>}
          {attempts > 0 && !busy && (
            <button type="button" className="ui-btn ui-btn-secondary" onClick={next}>
              Нова ціль
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
      <p className="ui-label">
        У серію та прогрес зараховуємо першу спробу для кожної цілі. Повторюйте дослід скільки
        завгодно.
      </p>
    </>
  );
}

export function Laboratory({ onExit, onRecord, grant, seed }: RunProps) {
  const [which, setWhich] = useState<Experiment>('range');
  const [index, setIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  return (
    <PlayFrame
      mode="lab"
      onExit={onExit}
      stats={
        <span>
          Влучань поспіль <strong>{streak}</strong>
        </span>
      }
    >
      <div className="mg-lab-buttons ui-segment-track" role="group" aria-label="Досліди">
        {(Object.keys(LABS) as Experiment[]).map((id) => (
          <button
            key={id}
            type="button"
            className="ui-choice"
            aria-pressed={which === id}
            onClick={() => {
              if (which === id) return;
              setWhich(id);
              setIndex((i) => i + 1);
            }}
          >
            {LABS[id]}
          </button>
        ))}
      </div>
      <ExperimentView
        key={index}
        which={which}
        index={index}
        seed={seed}
        next={() => setIndex((i) => i + 1)}
        submit={(...args) => {
          onRecord(...args);
          const hit = args[1];
          if (hit) grant({ type: 'record', game: 'lab', score: streak + 1 });
          setStreak(hit ? streak + 1 : 0);
        }}
      />
    </PlayFrame>
  );
}
