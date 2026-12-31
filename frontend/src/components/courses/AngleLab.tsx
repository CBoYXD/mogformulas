import { useMemo, useState, type PointerEvent } from 'react';
import { FitFormula } from '../FitFormula';
import { arc, polar, rad, radianLabel } from './angleGeometry';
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

export { radianLabel } from './angleGeometry';

const radius = 92;
const surface = 'var(--ui-sheet)';
const secondLabel = (ratio: number) => (ratio === 0.5 ? 'α/2' : ratio + 'α');

const circleScale = (
  <>
    <g stroke={muted}>
      <circle r={radius} strokeWidth="1.4" strokeOpacity=".82" />
      <path d="M-101 0H101M0 101V-101" strokeWidth="1.2" opacity=".57" />
      {Array.from({ length: 24 }, (_, i) =>
        i % 6 === 0 ? null : (
          <path key={i} d={i % 2 ? 'M90 0H93' : 'M88 0H94'} transform={`rotate(${i * 15})`} />
        ),
      )}
    </g>
    <g fill={muted} textAnchor="middle" fontSize="13">
      <text y="-106">90°</text>
      <text x="-122" y="4">
        180°
      </text>
      <text y="115">270°</text>
      <text x="117" y="4">
        0°
      </text>
    </g>
  </>
);

function rayLabel(angle: number, gap = 22) {
  const { x, y } = polar(angle, radius + gap);
  // Keep even the widest label (α/2) clear of the four bearings and SVG edges.
  return {
    x: (x < 0 ? -1 : 1) * Math.max(36, Math.abs(x)),
    y: (y > 0 ? 1 : -1) * Math.max(23, Math.min(109, Math.abs(y))),
  };
}

function AngleComparison({ angle, ratio }: { angle: number; ratio: number }) {
  const a = angle % 360;
  const b = (angle * ratio) % 360;
  const first = rayLabel(a);
  const second = rayLabel(b, ratio === 0.5 ? 30 : 24);
  if (Math.abs(first.x - second.x) < 28 && Math.abs(first.y - second.y) < 26) {
    const nearer = Math.abs(first.y) <= Math.abs(second.y) ? first : second;
    nearer.y = nearer.y > 0 ? -23 : 23;
  }
  const rays = [
    { degrees: a, color: gold, label: 'α', position: first, size: 24 },
    { degrees: b, color: blue, label: secondLabel(ratio), position: second, size: 37 },
  ];
  // Split the disk at the two bearings so the fills never mix, even after a full turn.
  const sectors = a <= b ? rays : [rays[1], rays[0]];
  return (
    <>
      {sectors.map(({ degrees, color }, i) => {
        const edge = arc(radius, degrees, i ? sectors[0].degrees : 0);
        return (
          <g key={color}>
            <path d={edge + 'L0 0Z'} fill={color} fillOpacity=".24" />
            <path d={edge} stroke={color} strokeWidth="3" />
          </g>
        );
      })}
      {rays.map(({ degrees, color, label, position, size }) => {
        const { x, y } = polar(degrees, radius);
        return (
          <g key={color}>
            <path d={arc(size, degrees)} stroke={color} strokeWidth="2" />
            <path d={`M0 0L${x} ${y}`} stroke={color} strokeWidth="2.6" />
            <path d={`M${x} 0V${y}`} stroke={color} strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx={x} r="3.6" fill={color} stroke={surface} strokeWidth="1.2" />
            <text className="cr-ray-label" x={position.x} y={position.y + 5} fill={color}>
              {label}
            </text>
          </g>
        );
      })}
    </>
  );
}

export function CirclePlot({
  angle,
  ratio = 1,
  shade = false,
  from,
  change,
}: {
  angle: number;
  ratio?: number;
  shade?: boolean;
  from?: number;
  change?: (value: number) => void;
}) {
  const update = (event: PointerEvent<SVGSVGElement>) => {
    if (!change) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (Math.hypot(point.x, point.y) < 12) return;
    const degrees = Math.round((Math.atan2(-point.y, point.x) * 180) / Math.PI);
    const wrapped = (degrees + 360) % 360;
    // Keep the nearest available turn, including the endpoints at 360° and 720°.
    const end = ratio === 0.5 ? 720 : 360;
    const lastTurn = Math.floor((end - wrapped) / 360);
    const turn = Math.max(0, Math.min(lastTurn, Math.round((angle - wrapped) / 360)));
    change(wrapped + 360 * turn);
  };
  const { x, y } = polar(angle, radius);
  const second = polar(angle * ratio, radius);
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
        (ratio === 1 ? '' : '. Кут ' + secondLabel(ratio) + ' дорівнює ' + angle * ratio + '°')
      }
      viewBox="-146 -124 292 248"
      fill="none"
      strokeLinecap="round"
      onPointerDown={(event) => {
        if (!change) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) update(event);
      }}
    >
      {circleScale}
      {ratio <= 1 && (
        <g fill={muted} fontSize="12" textAnchor="middle">
          {['I', 'II', 'III', 'IV'].map((roman, i) => (
            <text key={roman} x={i === 0 || i === 3 ? 126 : -126} y={i < 2 ? -84 : 92}>
              {roman}
            </text>
          ))}
        </g>
      )}
      {shade && (
        <>
          <path d={arc(radius, 150, 30) + 'Z'} fill={green} fillOpacity=".18" />
          <path d={arc(radius, 150, 30)} stroke={green} strokeWidth="4" />
          <path d="M-104 -46H104" stroke={green} strokeDasharray="4 3" />
          <text x="-120" y="-42" fill={green} fontSize="14">
            ½
          </text>
        </>
      )}
      {ratio === 1 ? (
        <>
          <path d={`M0 0H${x}V${y}Z`} fill={gold} fillOpacity=".12" />
          <path d={`M0 0H${x}`} stroke={blue} strokeWidth="3" />
          <path d={`M${x} 0V${y}`} stroke={green} strokeWidth="3" />
          <path d={`M0 ${y}H${x}`} stroke={green} strokeDasharray="3 3" />
          {from == null ? (
            <path d={arc(24, angle % 360)} stroke={gold} strokeWidth="2" />
          ) : (
            <>
              <path
                d={`M0 0L${polar(from, radius).x} ${polar(from, radius).y}`}
                stroke={gold}
                strokeDasharray="4 3"
                strokeWidth="2.5"
              />
              <path
                d={arc(38, Math.max(from, angle), Math.min(from, angle)) + 'L0 0Z'}
                fill={gold}
                fillOpacity=".22"
                stroke={gold}
              />
              <text
                x={polar((from + angle) / 2, 56).x}
                y={polar((from + angle) / 2, 56).y + 4}
                textAnchor="middle"
                stroke="var(--ui-sheet)"
                strokeWidth="3"
                paintOrder="stroke"
                fill="var(--ui-ink)"
                fontSize="14"
              >
                α
              </text>
            </>
          )}
          <path d={`M0 0L${x} ${y}`} stroke={gold} strokeWidth="2.6" />
        </>
      ) : (
        <AngleComparison angle={angle} ratio={ratio} />
      )}
      <circle r="3.7" fill="var(--ui-ink)" stroke={surface} strokeWidth="1.5" />
      <circle cx={x} cy={y} r="9" fill={gold} stroke={surface} strokeWidth="2" />
      <circle cx={x} cy={y} r="3.8" fill={surface} />
      {ratio !== 1 && (
        <circle
          cx={second.x}
          cy={second.y}
          r={Math.min(6, 4 + Math.hypot(x - second.x, y - second.y) / 7)}
          fill={blue}
          stroke={surface}
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
}

function AngleReadings({ degrees, ratio }: { degrees: number; ratio: number }) {
  return (
    <div className="cr-angle-values">
      <div aria-hidden="true">
        <span />
        <span>Кут</span>
        <span>Косинус</span>
        <span>Синус</span>
      </div>
      {[1, ratio].map((k) => {
        const input = k === 1;
        const angle = degrees * k;
        const label = input ? 'α' : secondLabel(k);
        return (
          <dl key={k} className="cr-readout" style={{ color: input ? gold : blue }}>
            <dt>
              <svg aria-hidden="true" viewBox="0 0 26 14" width="26" height="14">
                <path
                  d="M0 7H26"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={input ? '4 3' : undefined}
                />
                <circle
                  cx="13"
                  cy="7"
                  r="4"
                  fill={input ? surface : 'currentColor'}
                  stroke="currentColor"
                  strokeWidth={input ? 2.5 : 0}
                />
              </svg>
              {label}
            </dt>
            <dd>{fmt(angle)}°</dd>
            <dt className="sr-only">Косинус {label}</dt>
            <dd>{fmt(Math.cos(rad(angle)))}</dd>
            <dt className="sr-only">Синус {label}</dt>
            <dd>{fmt(Math.sin(rad(angle)))}</dd>
          </dl>
        );
      })}
    </div>
  );
}

const ordinate = (t: number) => 39 - 30 * Math.cos(rad(t));

// Plot both functions against the same input, including two turns for α/2.
function CompareCosines({ degrees, ratio }: { degrees: number; ratio: number }) {
  const end = ratio === 0.5 ? 720 : 360;
  const curves = useMemo(
    () =>
      [1, ratio].map((k) =>
        segmentPath(
          0,
          end,
          (t) => 25 + (t / end) * 275,
          (t) => ordinate(k * t),
          144,
        ),
      ),
    [end, ratio],
  );
  const cursor = 25 + (degrees / end) * 275;
  return (
    <svg
      role="img"
      className="cr-plot cr-wave cr-cosines"
      viewBox="0 0 318 96"
      fill="none"
      strokeLinecap="round"
      aria-label={'Графіки cos α і cos ' + secondLabel(ratio) + ' для кута ' + degrees + '°'}
    >
      <path stroke={grid} d="M25 9H300M25 69H300" strokeDasharray="3 4" />
      <path stroke={grid} d="M25 39H300" strokeWidth="1.4" />
      <g textAnchor="middle" fill={muted} fontSize="12.5">
        <text x="9" y="13">
          1
        </text>
        <text x="9" y="43">
          0
        </text>
        <text x="9" y="73">
          −1
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${25 + (275 * i) / 4} 0)`}>
            <path d="M0 6V72" stroke={grid} opacity=".65" />
            <text y="91">{(end * i) / 4}°</text>
          </g>
        ))}
      </g>
      <path d={curves[0]} stroke={gold} strokeWidth="2.1" strokeDasharray="5 4" />
      <path d={curves[1]} stroke={blue} strokeWidth="2.4" />
      <path stroke={muted} strokeWidth="1.2" d={`M${cursor} 4V74`} />
      <circle
        cx={cursor}
        cy={ordinate(degrees)}
        r="5.6"
        fill={gold}
        stroke={surface}
        strokeWidth="1.4"
      />
      <circle cx={cursor} cy={ordinate(degrees)} r="2.1" fill={surface} />
      <circle cx={cursor} cy={ordinate(degrees * ratio)} r="3.9" stroke={surface} fill={blue} />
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
              : 'Перетягніть золоту точку по колу.' + (ratio === 0.5 ? ' Спробуйте 420°.' : '')}
      </p>
      <CirclePlot
        angle={degrees}
        ratio={ratio}
        shade={type === 'inequality'}
        change={table ? undefined : setDegrees}
      />
      {ratio !== 1 && (
        <>
          <AngleReadings degrees={degrees} ratio={ratio} />
          <CompareCosines degrees={degrees} ratio={ratio} />
        </>
      )}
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
            detail={ratio !== 1 ? radianLabel(degrees) + ' рад' : undefined}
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
        ratio === 1 && (
          <>
            <Readout
              items={[
                [radianLabel(degrees) + ' рад', degrees + '°', gold],
                ['cos α', fmt(cos), blue],
                ['sin α', fmt(sin), green],
              ]}
            />
            {type === 'sine' ? (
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
        )
      )}
    </>
  );
}
