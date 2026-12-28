import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { Atom, Axis3D, Infinity as Loop, Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { useMotion } from '../hooks/useMotion';
import { mountMobius } from './modes/three/MobiusScene';
import { mountWave } from './modes/three/WaveScene';
import { MathFormula } from './MathFormula';
import { ThreeStage } from './modes/three/ThreeStage';
import { mountCradle } from './modes/three/CradleScene';
import { ProjectedStage } from './modes/three/ProjectedStage';

const models = [
  {
    id: 'cradle',
    title: 'Маятник Ньютона',
    hint: 'Відтягніть крайню кульку',
    explain:
      'Під час зіткнення імпульс передається крізь ряд кульок. Якщо відпустити одну кульку, на іншому кінці відхилиться теж одна.',
    icon: Atom,
    mount: mountCradle,
    formula: String.raw`\vec p = m\vec v`,
  },
  {
    id: 'mobius',
    title: 'Стрічка Мебіуса',
    hint: 'Поверніть стрічку й простежте за точкою',
    explain:
      'За один оберт точка опиняється по інший бік від середини стрічки. Щоб повернутися на старт, їй потрібні два оберти.',
    icon: Loop,
    mount: mountMobius,
    formula: String.raw`\vec r(t+4\pi)=\vec r(t)`,
  },
  {
    id: 'wave',
    title: 'Графік функції',
    hint: 'Поверніть графік',
    explain:
      'Висота поверхні залежить від двох координат. Золота лінія показує переріз при y = 0, де залишається звичайна синусоїда.',
    icon: Axis3D,
    mount: mountWave,
    formula: String.raw`z=\sin x\cos y`,
  },
] as const;

export function StudyModel() {
  const [noWebGL, setNoWebGL] = useState(false);
  const [selected, setSelected] = useState(() => {
    const id =
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(window.location.search).get('model');
    return Math.max(
      0,
      models.findIndex((m) => m.id === id),
    );
  });
  const [expanded, setExpanded] = useState(false);
  const [speed, setSpeed] = useState(1);
  const panel = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const stageId = useId();
  useLayoutEffect(() => {
    if (expanded) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [expanded]);
  const motion = useMotion();
  const [manualPause, setPaused] = useState<boolean>();
  const paused = manualPause ?? !motion;
  const fallback = useCallback(() => setNoWebGL(true), []);
  const model = models[selected];
  const controls = {
    paused,
    speed: expanded ? speed : 1,
    ariaLabel: model.title + '. ' + model.hint + '. Керування стрілками на клавіатурі.',
  };
  return (
    <div
      className="study-model"
      data-model={model.id}
      ref={panel}
      data-expanded={expanded}
      onKeyDown={(event) => {
        if (expanded && event.key === 'Escape') {
          setExpanded(false);
          expandButton.current?.focus({ preventScroll: true });
        }
      }}
    >
      <div className="model-view" id={stageId}>
        {noWebGL ? (
          <ProjectedStage key={model.id} model={model.id} {...controls} />
        ) : (
          <ThreeStage
            key={model.id}
            inline
            environment={model.id === 'cradle'}
            heightClass="h-full"
            onUnavailable={fallback}
            onReady={model.mount}
            {...controls}
          />
        )}
      </div>
      <div className="model-tools" role="group" aria-label="Моделі з математики та фізики">
        {models.map(({ title, icon: Icon }, i) => (
          <button
            key={title}
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <Icon size={17} />
          </button>
        ))}
        <button
          type="button"
          aria-label={paused ? 'Продовжити анімацію' : 'Зупинити анімацію'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <button
          type="button"
          ref={expandButton}
          aria-controls={stageId}
          aria-expanded={expanded}
          aria-label={expanded ? 'Згорнути модель' : 'Розгорнути модель'}
          title={expanded ? 'Згорнути модель' : 'Розгорнути модель'}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      <div className="model-caption">
        <span>{model.title}</span>
        <MathFormula latex={model.formula} />
      </div>
      {expanded && (
        <div className="model-info">
          <div>
            <strong>{model.hint}</strong>
            <p>{model.explain}</p>
          </div>
          <div aria-label="Швидкість моделі" role="group" className="ui-segment-track">
            {[0.5, 1, 1.5].map((n) => (
              <button
                key={n}
                type="button"
                className="ui-choice"
                aria-pressed={speed === n}
                onClick={() => setSpeed(n)}
              >
                {n.toLocaleString('uk-UA')}×
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
