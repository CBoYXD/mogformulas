import { useId, useMemo, useState, type PointerEvent } from 'react';
import { ChartSpline } from 'lucide-react';
import type { Curve } from './curve';
import { curves, groups, cardCurve, cardPoint, calculusPair, type CurveId } from './functions';
import type { FormulaItem } from '../../types/curriculum';
import { graphWindow, plotPath, valueAt } from './plot';
import { radianLabel } from '../courses/angleGeometry';
import './graph.css';

const pi = Math.PI;
type GraphGroup = keyof typeof groups;
const sections = Object.keys(groups) as GraphGroup[];
const format = (x: number) =>
  String(Number(x.toFixed(3)))
    .replace('.', ',')
    .replace('-', '−');
const roots: [number, string][] = [
  [Math.SQRT1_2, '√2/2'],
  [Math.sqrt(3) / 2, '√3/2'],
  [Math.sqrt(3), '√3'],
  [1 / Math.sqrt(3), '√3/3'],
  [2 + Math.sqrt(3), '2 + √3'],
  [2 - Math.sqrt(3), '2 − √3'],
];
function reading(v: number, angular = false) {
  if (!Number.isFinite(v)) return 'не визначено';
  const exact = angular && roots.find(([n]) => Math.abs(Math.abs(v) - n) < 1e-10);
  if (exact) {
    const value = exact[1];
    const signed = v > 0 ? value : value.includes(' ') ? '−(' + value + ')' : '−' + value;
    return '= ' + signed + ' ≈ ' + format(v);
  }
  const sign = Math.abs(v - Number(v.toFixed(3))) < 1e-10 ? '= ' : '≈ ';
  return sign + format(v);
}
const compare: Partial<Record<CurveId, CurveId>> = {
  log: 'logHalf',
  logHalf: 'log',
  exp: 'decay',
  decay: 'exp',
  sin: 'cos',
  cos: 'sin',
  sinSq: 'cosSq',
  cosSq: 'sinSq',
  sin2: 'sin',
  cos2: 'cos',
  tan2: 'tan',
  cos3: 'cos',
  sin3: 'sin',
  half: 'cos',
  halfSin: 'sin',
  halfCosSq: 'halfSinSq',
  halfSinSq: 'halfCosSq',
  tan: 'cot',
  cot: 'tan',
  halfTan: 'tan',
  square: 'line',
  shifted: 'square',
  abs: 'line',
  steep: 'line',
  linear: 'square',
  asin: 'acos',
  acos: 'asin',
  atan: 'acot',
  acot: 'atan',
  root: 'square',
  downward: 'square',
  transformed: 'square',
  displacedRoot: 'root',
  period: 'sin',
  logThree: 'log',
  e: 'exp',
  lg: 'ln',
  ln: 'log',
};
export function Graph({
  id,
  start,
  fixed,
  topic,
}: {
  id: CurveId;
  start?: number;
  fixed?: number;
  topic?: string;
}) {
  const curve: Curve = curves[id];
  const otherId = compare[id];
  const [showBoth, setShowBoth] = useState(curve.showBoth ?? false);
  const companion: Curve | undefined =
    calculusPair(id, topic) ?? (otherId ? curves[otherId] : undefined);
  const other = showBoth ? companion : undefined;
  const [selected, setPosition] = useState(start ?? curve.initial ?? 1);
  const position = fixed ?? selected;
  const clipId = useId();
  const angular = curve.radians;
  const view = useMemo(() => graphWindow(curve), [curve]);
  const { min, max, low, limit, xTicks, yTicks, X, Y } = view;
  const line = useMemo(() => plotPath(curve, view), [curve, view]);
  const comparison = useMemo(() => other && plotPath(other, view), [other, view]);
  const y = valueAt(curve, position);
  const y2 = other ? valueAt(other, position) : NaN;
  const input = curve.input ?? 'x';
  const out = curve.label.split(/ [=≈] /)[0];
  const increment = curve.integer || max >= 90 ? 1 : 0.05;
  const range = angular ? 144 : Math.round((max - min) / increment);
  const at = (i: number) => min + ((max - min) * i) / range;
  const index = Math.round(((position - min) / (max - min)) * range);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    setPosition(at(Math.round(Math.max(0, Math.min(1, (x - 32) / 346)) * range)));
  };
  const degreeOutput = ['α', 'β', 'γ'].includes(out) && Number.isFinite(y);
  const current = reading(y, angular) + (degreeOutput ? '°' : '');
  const degrees = Math.round((position * 180) / pi);
  let xText = format(position);
  if (angular) xText = degrees + '° (' + radianLabel(degrees) + ' рад)';
  else if (id === 'logThree' && position === 1 / 9) xText = '1/9';
  else if (id === 'segment') xText = (position === pi ? 'π' : xText) + ' рад';
  else if (input === 'α' || input === 'γ') xText += '°';
  const visible = y >= low && y <= limit;
  const visible2 = y2 >= low && y2 <= limit;
  const compareText = reading(y2, angular);
  const valueText =
    xText + ', ' + out + ' ' + current + (other ? '. ' + other.label + ' ' + compareText : '');
  return (
    <>
      <svg
        className={fixed === undefined ? 'fn-plane' : 'fn-plane fn-linked'}
        role="img"
        aria-label={curve.label + '. ' + input + ' = ' + valueText}
        viewBox="0 0 404 244"
        onPointerDown={
          fixed !== undefined
            ? undefined
            : (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                move(e);
              }
        }
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
        }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="32" y="18" width="346" height="200" />
          </clipPath>
        </defs>
        <g stroke="var(--ui-hair)">
          {xTicks.map((v) => (
            <path key={v} d={`M${X(v)} 18V218`} />
          ))}
          {yTicks.map((v) => (
            <path key={v} d={`M32 ${Y(v)}H378`} />
          ))}
        </g>
        <g stroke="var(--ui-ink-3)" fill="none">
          <path d={`M26 ${Y(0)}H389l-5 -4m5 4l-5 4M${X(0)} 222V7l-4 5m4 -5l4 5`} />
        </g>
        <g fill="var(--ui-ink-2)" textAnchor="middle" fontSize="13">
          {xTicks.map((v) => (
            <text key={v} x={X(v)} y={236}>
              {angular ? radianLabel(Math.round((v * 180) / pi)) : format(v)}
            </text>
          ))}
          {yTicks.map((v) => (
            <text key={v} x={15} y={Y(v) + 4}>
              {format(v)}
            </text>
          ))}
          <text x={393} y={Y(0) + 4}>
            {input}
          </text>
          <text x={X(0) + 14} y={13}>
            {out}
          </text>
        </g>
        <g clipPath={`url(#${clipId})`} fill="none">
          {[...new Set([...(curve.poles ?? []), ...(other?.poles ?? [])])].map((p) => (
            <path
              key={p}
              d={`M${X(p)} 18V218`}
              stroke="var(--ui-ink-3)"
              strokeWidth="1.5"
              strokeDasharray="3 5"
            />
          ))}
          {curve.vertical !== undefined && (
            <path d={`M${X(curve.vertical)} 18V218`} stroke="var(--ui-mark)" strokeWidth="2.5" />
          )}
          {curve.integer &&
            Array.from({ length: max - min + 1 }, (_, i) => {
              const n = min + i;
              const v = valueAt(curve, n);
              return (
                Number.isFinite(v) && (
                  <circle key={n} cx={X(n)} cy={Y(v)} r="4" fill="var(--ui-sky)" />
                )
              );
            })}
          <path d={line} stroke="var(--ui-sky)" strokeWidth="2.75" strokeLinejoin="round" />
          {other && (
            <path d={comparison} stroke="var(--ui-mark)" strokeWidth="2.5" strokeDasharray="7 3" />
          )}
          {visible2 && (
            <path
              stroke="var(--ui-mark)"
              strokeDasharray="3 3"
              d={`M${X(position)} ${Y(0)}V${Y(y2)}H${X(0)}`}
            />
          )}
          {visible && (
            <path
              stroke="var(--ui-ink-2)"
              strokeDasharray="3 3"
              d={`M${X(position)} ${Y(0)}V${Y(y)}H${X(0)}`}
            />
          )}
        </g>
        {curve.holes?.map(([x, h]) => (
          <circle
            key={x}
            cx={X(x)}
            cy={Y(h)}
            r="5"
            stroke="var(--ui-sky)"
            fill="var(--ui-well)"
            strokeWidth="2"
          />
        ))}
        {!visible && Number.isFinite(y) && (
          <path
            d="M-5 5L0 0L5 5"
            transform={`translate(${X(position)},${y > limit ? 19 : 217}) scale(1,${y > limit ? 1 : -1})`}
            stroke="var(--ui-sky)"
            strokeWidth="3"
            fill="none"
          />
        )}
        {visible && (
          <circle
            cx={X(position)}
            cy={Y(y)}
            r="5"
            stroke="var(--ui-sheet)"
            strokeWidth="2"
            fill="var(--ui-sky)"
          />
        )}
        {visible2 && (
          <circle
            className="fn-compared-point"
            cx={X(position)}
            cy={Y(y2)}
            r="7"
            fill="none"
            stroke="var(--ui-mark)"
            strokeWidth="2.5"
          />
        )}
      </svg>
      <div className="fn-read">
        <span>
          {input} = {xText}
        </span>
        <strong>
          {out} {current}
          {!visible && Number.isFinite(y) ? ' (за межами вікна)' : ''}
        </strong>
      </div>
      {fixed === undefined && (
        <input
          aria-label="Точка на графіку"
          aria-valuetext={valueText}
          type="range"
          min="0"
          max={range}
          value={index}
          onChange={(e) => setPosition(at(e.currentTarget.valueAsNumber))}
        />
      )}
      {fixed === undefined && companion && (
        <label className="fn-compare">
          <input
            type="checkbox"
            checked={showBoth}
            onChange={(e) => setShowBoth(e.target.checked)}
          />{' '}
          {companion.kind ? '' : 'Порівняти з '}
          {companion.label}
          {other && (
            <strong>
              {compareText}
              {!visible2 && Number.isFinite(y2) ? ' (за межами вікна)' : ''}
            </strong>
          )}
        </label>
      )}
      {fixed === undefined && <p>{curve.note}</p>}
      {other?.kind && (
        <p className="fn-help">
          {other.kind === 'derivative'
            ? 'Де пунктир над віссю x, синя крива зростає. Де він під віссю, вона спадає.'
            : 'Де синя крива над віссю x, первісна зростає. Де вона під віссю, первісна спадає. Інший вибір C зсуне пунктир угору чи вниз.'}
        </p>
      )}
    </>
  );
}

export function FunctionGraph({
  initial,
  expanded = false,
  start,
  topic,
  title = 'Графік функції',
}: {
  initial?: CurveId;
  expanded?: boolean;
  start?: number;
  topic?: string;
  title?: string;
}) {
  const [id, setId] = useState(initial ?? 'log');
  const [open, setOpen] = useState(expanded);
  const group = sections.find((name) => Object.hasOwn(groups[name], id))!;
  return (
    <details
      className="fn-graph"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <ChartSpline size={17} />
        {title}
        {(open || initial) && <span>{curves[id].label}</span>}
      </summary>
      {open && (
        <div className="fn-body">
          <div className="fn-pickers">
            <select
              className="ui-input"
              aria-label="Розділ графіків"
              value={group}
              onChange={(e) =>
                setId(Object.keys(groups[e.target.value as GraphGroup])[0] as CurveId)
              }
            >
              {sections.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <select
              className="ui-input"
              aria-label="Виберіть функцію"
              value={id}
              onChange={(e) => setId(e.target.value as CurveId)}
            >
              {Object.entries(groups[group]).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          {initial && id !== initial && (
            <button type="button" className="ui-link" onClick={() => setId(initial)}>
              Повернути початковий графік
            </button>
          )}
          <Graph id={id} topic={topic} start={id === initial ? start : undefined} key={id} />
        </div>
      )}
    </details>
  );
}

export function CardGraph({ card }: { card: FormulaItem }) {
  const initial = cardCurve(card);
  return (
    <FunctionGraph
      key={card.id}
      initial={initial}
      topic={card.id === 'm-int-10' ? undefined : card.topicId}
      start={cardPoint(card)}
      title={initial ? 'Графік до теми' : 'Графіки функцій'}
    />
  );
}
