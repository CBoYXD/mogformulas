import { useMemo, useState, type PointerEvent } from 'react';
import { FitFormula } from '../FitFormula';
import {
  blue,
  Choices,
  fmt,
  gold,
  green,
  grid,
  muted,
  Readout,
  segmentPath,
  Slider,
} from './labUi';

const rad = (angle: number) => (angle * Math.PI) / 180;
export function radianLabel(angle: number) {
  if (!angle) return '0';
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const unit = gcd(Math.abs(angle), 180);
  const n = angle / unit,
    d = 180 / unit;
  return (n === 1 ? '' : n === -1 ? '−' : String(n)) + 'π' + (d === 1 ? '' : '/' + d);
}

const x = (a: number) => 148 + 98 * Math.cos(rad(a));
const y = (a: number) => 123 - 98 * Math.sin(rad(a));

export function CirclePlot({
  angle,
  ratio = 1,
  shade = false,
  change,
}: {
  angle: number;
  ratio?: number;
  shade?: boolean;
  change?: (value: number) => void;
}) {
  const update = (event: PointerEvent<SVGSVGElement>) => {
    if (!change) return;
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (Math.hypot(123 - point.y, point.x - 148) < 12) return;
    const degrees = Math.round((Math.atan2(123 - point.y, point.x - 148) * 180) / Math.PI);
    const wrapped = (degrees + 360) % 360;
    // A half-angle can start on the second revolution. Keep the nearest turn when dragging.
    if (ratio === 0.5 && Math.abs(wrapped + 360 - angle) < Math.abs(wrapped - angle)) {
      change(wrapped + 360);
    } else change(wrapped);
  };
  const second = ratio * angle;
  const label = ratio === 0.5 ? 'α/2' : ratio + 'α';
  return (
    <svg
      role="img"
      className={'cr-plot cr-circle' + (change ? ' cr-draggable' : '')}
      aria-label={
        'Одиничне коло. Кут ' +
        angle +
        '°, косинус ' +
        fmt(Math.cos(rad(angle))) +
        ', синус ' +
        fmt(Math.sin(rad(angle))) +
        (ratio === 1 ? '' : '. Кут ' + label + ' дорівнює ' + second + '°')
      }
      viewBox="0 0 296 246"
      fill="none"
      onPointerDown={(event) => {
        if (!change) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) update(event);
      }}
    >
      <g stroke={grid}>
        <path d="M22 123H274M148 10V236" />
        <circle cx="148" cy="123" r="98" stroke={muted} />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={
              'M' +
              x(i * 15) +
              ' ' +
              y(i * 15) +
              'l' +
              -Math.cos(rad(i * 15)) * (i % 2 ? 3 : 6) +
              ' ' +
              Math.sin(rad(i * 15)) * (i % 2 ? 3 : 6)
            }
            stroke={muted}
          />
        ))}
      </g>
      <g fill={muted} fontSize="11" textAnchor="middle">
        <text x="148" y="16">
          90°
        </text>
        <text x="16" y="119">
          180°
        </text>
        <text x="148" y="237">
          270°
        </text>
        <text x="267" y="119">
          0°
        </text>
        {['I', 'II', 'III', 'IV'].map((roman, i) => (
          <text
            key={roman}
            x={148 + 112 * Math.cos(rad(45 + i * 90))}
            y={126 - 112 * Math.sin(rad(45 + i * 90))}
          >
            {roman}
          </text>
        ))}
      </g>
      {shade && (
        <>
          <path d={segmentPath(30, 150, x, y) + 'Z'} fill={green} fillOpacity=".18" />
          <path d={segmentPath(30, 150, x, y)} stroke={green} strokeWidth="4" />
          <path d="M44 74H252" stroke={green} strokeDasharray="4 3" />
          <text x="3" y="78" fill={green} fontSize="12">
            ½
          </text>
        </>
      )}
      <path d={'M148 123H' + x(angle) + 'V' + y(angle) + 'Z'} fill={gold} fillOpacity=".09" />
      <path d={'M148 123H' + x(angle)} stroke={blue} strokeWidth="3" />
      <path d={'M' + x(angle) + ' 123V' + y(angle)} stroke={green} strokeWidth="3" />
      <path d={'M148 ' + y(angle) + 'H' + x(angle)} stroke={green} strokeDasharray="3 3" />
      <path
        d={segmentPath(
          0,
          angle % 360,
          (t) => 148 + 24 * Math.cos(rad(t)),
          (t) => 123 - 24 * Math.sin(rad(t)),
          52,
        )}
        stroke={gold}
        strokeWidth="2"
      />
      {ratio !== 1 && (
        <>
          <path
            d={'M148 123L' + x(second) + ' ' + y(second) + 'V123'}
            stroke={blue}
            strokeDasharray="5 4"
            strokeWidth="2"
          />
          <circle cx={x(second)} cy={y(second)} r="5.5" fill={blue} />
        </>
      )}
      <path d={'M148 123L' + x(angle) + ' ' + y(angle)} stroke={gold} strokeWidth="2.5" />
      <circle cx="148" cy="123" r="3" fill={muted} />
      <circle cx={x(angle)} cy={y(angle)} r="12" fill={gold} fillOpacity=".16" />
      <circle
        cx={x(angle)}
        cy={y(angle)}
        r="5"
        fill={gold}
        stroke="var(--ui-sheet)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

const ordinate = (t: number) => 34 - 24 * Math.cos(rad(t));

// Plot both functions against the same input, including two turns for α/2.
function CompareCosines({ degrees, ratio }: { degrees: number; ratio: number }) {
  const end = ratio === 0.5 ? 720 : 360;
  const second = ratio === 0.5 ? 'α/2' : ratio + 'α';
  const curves = useMemo(
    () =>
      [1, ratio].map((k) =>
        segmentPath(
          0,
          end,
          (t) => 14 + (t / end) * 272,
          (t) => ordinate(k * t),
          144,
        ),
      ),
    [end, ratio],
  );
  const cursor = 14 + (degrees / end) * 272;
  return (
    <svg
      role="img"
      className="cr-plot cr-wave"
      viewBox="0 0 300 80"
      fill="none"
      aria-label={'Графіки cos α і cos ' + second + ' для кута ' + degrees + '°'}
    >
      <path stroke={grid} d="M14 10H286 M14 34H286 M14 58H286 M14 5V61 M150 5V61 M286 5V61" />
      <path d={curves[0]} stroke={gold} strokeWidth="1.8" strokeDasharray="5 3" />
      <path d={curves[1]} stroke={blue} strokeWidth="2.4" />
      <path stroke={muted} d={'M' + cursor + ' 4V62'} />
      <circle cx={cursor} cy={ordinate(degrees)} r="4.5" fill={gold} />
      <circle
        cx={cursor}
        cy={ordinate(degrees * ratio)}
        r="3.5"
        stroke="var(--ui-sheet)"
        fill={blue}
      />
      <g textAnchor="middle" fill={muted} fontSize="11">
        <text x="14" y="76">
          0°
        </text>
        <text x="150" y="76">
          {end / 2}°
        </text>
        <text x="285" y="76">
          {end}°
        </text>
        <text x="72" y="76" fill={gold}>
          cos α
        </text>
        <text x="222" y="76" fill={blue}>
          cos {second}
        </text>
      </g>
    </svg>
  );
}

const tableAngles = [0, 30, 45, 60, 90];
const exact = ['0', '\\tfrac12', '\\tfrac{\\sqrt2}2', '\\tfrac{\\sqrt3}2', '1'];
const tan = ['0', '\\tfrac{\\sqrt3}3', '1', '\\sqrt3', '\\text{не існує}'];

export function AngleLab({
  type,
}: {
  type: 'circle' | 'double' | 'triple' | 'half' | 'table' | 'sine' | 'inequality';
}) {
  const [degrees, setDegrees] = useState(type === 'half' ? 240 : type === 'inequality' ? 64 : 30);
  const ratio = type === 'half' ? 0.5 : type === 'double' ? 2 : type === 'triple' ? 3 : 1;
  const [amplitude, setAmplitude] = useState(1);
  const [frequency, setFrequency] = useState(1);
  const [hide, setHide] = useState(false);
  const angle = rad(degrees);
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const extra = angle * ratio;
  const index = tableAngles.indexOf(degrees);
  const table = type === 'table';
  return (
    <>
      <p>
        {table
          ? 'Виберіть кут і порівняйте довжини проєкцій.'
          : type === 'inequality'
            ? 'Зелена дуга відповідає sin α ≥ 1/2. Рухайте точку вздовж кола.'
            : ratio === 1
              ? 'Перетягніть точку або змініть кут повзунком.'
              : 'Золота точка показує α, блакитна — ' +
                (ratio === 0.5 ? 'α/2. Спробуйте 420°.' : ratio + 'α. Перетягніть золоту точку.')}
      </p>
      <CirclePlot
        angle={degrees}
        ratio={ratio}
        shade={type === 'inequality'}
        change={table ? undefined : setDegrees}
      />
      {ratio !== 1 && <CompareCosines degrees={degrees} ratio={ratio} />}
      {type === 'sine' && (
        <>
          <svg
            className="cr-plot cr-wave"
            role="img"
            aria-label={
              'Хвиля з амплітудою ' + amplitude + ' та частотою ' + frequency + ' за один оберт'
            }
            viewBox="0 0 300 94"
            fill="none"
          >
            <path d="M8 45H292 M9 5V85 M150 5V85 M291 5V85" stroke={grid} />
            <path
              d={segmentPath(
                0,
                360,
                (t) => 9 + (t * 282) / 360,
                (t) => 45 - amplitude * 17 * Math.sin(frequency * rad(t)),
                160,
              )}
              stroke={green}
              strokeWidth="2"
            />
            <circle
              cx={9 + (degrees * 282) / 360}
              cy={45 - amplitude * 17 * Math.sin(frequency * angle)}
              fill={gold}
              r="4"
            />
            <g fontSize="10" fill={muted}>
              <text x="7" y="93">
                0
              </text>
              <text x="147" y="93">
                π
              </text>
              <text x="278" y="93">
                2π
              </text>
            </g>
          </svg>
          <div className="cr-twin">
            <Slider
              min={0.5}
              max={2}
              step={0.5}
              label="Амплітуда A"
              value={amplitude}
              onChange={setAmplitude}
            />
            <Slider min={1} max={4} label="Множник k" value={frequency} onChange={setFrequency} />
          </div>
        </>
      )}
      {table ? (
        <Choices
          label="Табличний кут"
          options={tableAngles.map((a) => ({ value: a, label: a + '°' }))}
          value={degrees}
          onChange={setDegrees}
        />
      ) : (
        <>
          <Slider
            min={0}
            max={type === 'half' ? 720 : 360}
            playback={9}
            label="Кут α"
            unit="°"
            value={degrees}
            onChange={setDegrees}
          />
          <Choices
            label="Вибрати кут"
            value={degrees}
            onChange={setDegrees}
            options={(type === 'half'
              ? [60, 180, 240, 360, 420, 600]
              : [0, 30, 45, 60, 90, 120, 180, 270]
            ).map((a) => ({ value: a, label: a + '°' }))}
          />
        </>
      )}
      {table ? (
        <div className="cr-exact">
          <button type="button" className="ui-link" onClick={() => setHide((v) => !v)}>
            {hide ? 'Показати значення' : 'Приховати й пригадати'}
          </button>
          {!hide && (
            <dl className="cr-readout">
              {[
                ['sin', exact[index]],
                ['cos', exact[4 - index]],
                ['tg', tan[index]],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>
                    {label} {degrees}°
                  </dt>
                  <dd>
                    <FitFormula displayMode latex={value} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : (
        <>
          <Readout
            items={[
              [radianLabel(degrees) + ' рад', degrees + '°', gold],
              ['cos α', fmt(cos), ratio === 1 ? blue : gold],
              ['sin α', fmt(sin), green],
            ]}
          />
          {ratio !== 1 ? (
            <Readout
              items={[
                [ratio === 0.5 ? 'α/2' : ratio + 'α', fmt(degrees * ratio) + '°', blue],
                ['Косинус', fmt(Math.cos(extra)), blue],
                ['Синус', fmt(Math.sin(extra)), green],
              ]}
            />
          ) : type === 'sine' ? (
            <Readout
              items={[
                ['Період', radianLabel(360 / frequency)],
                ['A sin(kα)', fmt(amplitude * Math.sin(frequency * angle)), gold],
              ]}
            />
          ) : type === 'inequality' ? (
            <strong style={{ color: sin >= 0.5 - 1e-10 ? green : muted }}>
              {sin >= 0.5 - 1e-10 ? 'Точка на дузі' : 'Точка поза дугою'}
            </strong>
          ) : (
            <Readout
              items={[
                ['tg α', Math.abs(cos) < 1e-9 ? 'не існує' : fmt(sin / cos)],
                ['sin² α + cos² α', fmt(sin * sin + cos * cos)],
              ]}
            />
          )}
        </>
      )}
    </>
  );
}
