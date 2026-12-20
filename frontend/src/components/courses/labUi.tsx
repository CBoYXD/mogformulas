import type { ReactNode } from 'react';

export const gold = 'var(--ui-mark)';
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

export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  return (
    <label className="cr-slider">
      <span>
        {label}
        <strong>
          {fmt(value)}
          {unit}
        </strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={fmt(value) + unit}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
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
