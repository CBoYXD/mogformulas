import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';

export const gold = 'var(--cr-gold, var(--ui-mark))';
export const blue = 'var(--cr-blue)';
export const green = 'var(--cr-green)';
export const muted = 'var(--ui-ink-3)';
export const grid = 'var(--ui-line)';

export function fmt(value: number, digits = 3) {
  if (!Number.isFinite(value)) return 'не визначено';
  return String(Number(value.toFixed(digits)))
    .replace('.', ',')
    .replace('-', '−');
}

interface SliderProps {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  detail?: string;
  /** Seconds for one full sweep. Never starts automatically. */
  playback?: number;
}

function PlayRange({ label, value, min, max, step = 1, onChange, playback = 6 }: SliderProps) {
  const [start, setStart] = useState<number>();
  const button = useRef<HTMLButtonElement>(null);
  const playing = start !== undefined;
  const action = (playing ? 'Призупинити' : 'Відтворити') + ' · ' + label;
  useEffect(() => {
    if (start === undefined || max <= min) return;
    let frame = 0;
    let last = start;
    onChange(start);
    const began = performance.now();
    function stop() {
      cancelAnimationFrame(frame);
      setStart(undefined);
    }
    function interrupt(event: Event) {
      if (!button.current?.contains(event.target as Node)) stop();
    }
    const advance = (time: number) => {
      const t = Math.max(0, time - began) / (playback * 1000);
      const ticks = Math.round((start - min + t * (max - min)) / step);
      const next = Math.min(max, Number((min + ticks * step).toFixed(6)));
      if (next !== last) {
        last = next;
        onChange(next);
      }
      if (next >= max) stop();
      else frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
    document.addEventListener('pointerdown', interrupt, true);
    document.addEventListener('keydown', interrupt, true);
    document.addEventListener('visibilitychange', stop);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', interrupt, true);
      document.removeEventListener('keydown', interrupt, true);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [min, max, step, start, playback, onChange]);
  return (
    <button
      type="button"
      ref={button}
      className="cr-play"
      aria-label={action}
      title={action}
      disabled={max <= min}
      aria-pressed={playing}
      onClick={() => setStart(playing ? undefined : value >= max ? min : value)}
    >
      {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
    </button>
  );
}

export function Slider(props: SliderProps) {
  const { label, value, min, max, step = 1, onChange, unit = '', playback } = props;
  const id = useId();
  return (
    <div className="cr-slider">
      <label htmlFor={id}>
        {label}
        <strong>
          {props.detail && props.detail + ' · '}
          {fmt(value)}
          {unit}
        </strong>
      </label>
      <div className="cr-track">
        {playback && <PlayRange {...props} />}
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={fmt(value) + unit}
          style={
            {
              '--fill': (max === min ? 0 : ((value - min) * 100) / (max - min)) + '%',
            } as CSSProperties
          }
          onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}

export function Choices<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="cr-choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Readout({ items }: { items: [label: string, value: string, color?: string][] }) {
  return (
    <dl className="cr-readout">
      {items.map(([key, value, color]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd style={{ color }}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Plot({ description, children }: { description: string; children: ReactNode }) {
  return (
    <svg role="img" aria-label={description} viewBox="0 0 340 202" fill="none" className="cr-plot">
      {children}
    </svg>
  );
}

export function segmentPath(
  start: number,
  end: number,
  x: (t: number) => number,
  y: (t: number) => number,
  count = 100,
) {
  let path = '';
  for (let i = 0; i <= count; i++) {
    const t = start + ((end - start) * i) / count;
    path += (i ? 'L' : 'M') + x(t).toFixed(2) + ' ' + y(t).toFixed(2);
  }
  return path;
}
