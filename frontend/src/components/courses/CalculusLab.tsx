import { useState } from 'react';
import { FitFormula } from '../FitFormula';
import {
  blue,
  Choices,
  fmt,
  gold,
  green,
  grid,
  muted,
  Plot,
  Readout,
  segmentPath,
  Slider,
} from './labUi';

export const integrands = [
  { name: 'x', f: (x: number) => x, F: (x: number) => (x * x) / 2 },
  { name: 'x²', f: (x: number) => x * x, F: (x: number) => x ** 3 / 3 },
  { name: 'sin x', f: Math.sin, F: (x: number) => -Math.cos(x) },
  { name: 'x − 1', f: (x: number) => x - 1, F: (x: number) => (x * x) / 2 - x },
];

export function riemann(index: number, a: number, b: number, n: number, midpoint = false) {
  const { f, F } = integrands[index];
  const step = (b - a) / n;
  const values = Array.from({ length: n }, (_, i) => f(a + (i + (midpoint ? 0.5 : 0)) * step));
  return { values, step, sum: values.reduce((s, h) => s + step * h, 0), exact: F(b) - F(a) };
}

function Axes({ x, y }: { x: number; y: number }) {
  return (
    <>
      <path d={'M15 ' + y + 'H326 M' + x + ' 10V190'} stroke={muted} strokeOpacity=".75" />
      <g fill={muted} fontSize="11" fontStyle="italic">
        <text x="329" y={y + 4}>
          x
        </text>
        <text x={x - 12} y="14">
          y
        </text>
      </g>
    </>
  );
}

export function IntegralPlot({
  index = 1,
  a = 0,
  b = 2,
  n = 10,
  midpoint = false,
}: {
  index?: number;
  a?: number;
  b?: number;
  n?: number;
  midpoint?: boolean;
}) {
  const { f, name } = integrands[index];
  const { values, step, sum } = riemann(index, a, b, n, midpoint);
  const left = Math.min(a - 0.25, -0.25),
    right = Math.max(b + 0.25, 1);
  const x = (t: number) => 22 + ((t - left) / (right - left)) * 299;
  const heights = Array.from({ length: 120 }, (_, i) => f(left + ((right - left) * i) / 119));
  const low = Math.min(...heights, 0),
    high = Math.max(...heights, 0);
  const y = (t: number) => 172 - ((t - low) * 154) / (high - low);
  return (
    <Plot
      description={'Графік y = ' + name + '. Сума ' + n + ' прямокутників дорівнює ' + fmt(sum)}
    >
      <Axes x={x(0)} y={y(0)} />
      {values.map((value, i) => (
        <rect
          key={i}
          x={x(a + step * i)}
          y={Math.min(y(0), y(value))}
          height={Math.abs(y(0) - y(value))}
          width={x(a + step) - x(a)}
          fill={value >= 0 ? blue : gold}
          fillOpacity=".2"
          stroke={value >= 0 ? blue : gold}
          strokeWidth=".8"
        />
      ))}
      <path d={segmentPath(left, right, x, (t) => y(f(t)))} stroke={gold} strokeWidth="2.5" />
      {[a, b].map((v) => (
        <g key={v}>
          <path d={'M' + x(v) + ' ' + y(0) + 'V' + y(f(v))} stroke={muted} strokeDasharray="3 3" />
          <circle cx={x(v)} cy={y(f(v))} r="3.5" fill={gold} />
          <text x={x(v)} y={y(0) + 15} fill={muted} textAnchor="middle" fontSize="12">
            {fmt(v)}
          </text>
        </g>
      ))}
    </Plot>
  );
}

function IntegralLab() {
  const [index, setIndex] = useState(0);
  const [a, setA] = useState(0);
  const [b, setB] = useState(2);
  const [n, setN] = useState(4);
  const [sample, setSample] = useState(0);
  const { sum, exact } = riemann(index, a, b, n, sample === 1);
  return (
    <>
      <p>Змінюйте межі та кількість смужок. Порівняйте наближення з точним результатом.</p>
      <Choices
        label="Функція"
        value={index}
        onChange={setIndex}
        options={integrands.map(({ name }, i) => ({ value: i, label: name }))}
      />
      <IntegralPlot index={index} a={a} b={b} n={n} midpoint={sample === 1} />
      <Readout
        items={[
          ['Сума', fmt(sum, 4), blue],
          ['Інтеграл', fmt(exact, 4), gold],
          ['Похибка', fmt(Math.abs(sum - exact), 4)],
        ]}
      />
      <div className="cr-twin">
        <Slider label="Межа a" min={-3} max={b - 0.5} step={0.5} value={a} onChange={setA} />
        <Slider label="Межа b" min={a + 0.5} max={5} step={0.5} value={b} onChange={setB} />
      </div>
      <Slider playback={6} label="Прямокутники" min={1} max={80} value={n} onChange={setN} />
      <Choices
        label="Висота смужки"
        value={sample}
        onChange={setSample}
        options={[
          { value: 0, label: 'Лівий край' },
          { value: 1, label: 'Середина' },
        ]}
      />
    </>
  );
}

function AreaLab() {
  const [slope, setSlope] = useState(1);
  const [power, setPower] = useState(2);
  const end = slope ** (1 / (power - 1));
  const mid = end * 0.6;
  const x = (t: number) => 38 + (t / end) * 253;
  const y = (t: number) => 170 - (t / (slope * end)) * 116;
  return (
    <>
      <p>Порівняйте пряму й степеневу функцію. Висота блакитного відрізка дає різницю значень.</p>
      <Choices
        label="Друга крива"
        value={power}
        options={[
          { value: 2, label: 'x²' },
          { value: 3, label: 'x³' },
        ]}
        onChange={setPower}
      />
      <Plot
        description={
          'Площа між y = ' + fmt(slope) + 'x та y = x у степені ' + power + ' на додатній півосі'
        }
      >
        <Axes x={x(0)} y={y(0)} />
        <path d={segmentPath(0, end, x, (t) => y(t ** power)) + 'Z'} fill={blue} fillOpacity=".2" />
        <path
          d={segmentPath(0, end * 1.1, x, (t) => y(t ** power))}
          stroke={green}
          strokeWidth="2.5"
        />
        <path
          d={segmentPath(0, end * 1.1, x, (t) => y(slope * t))}
          stroke={gold}
          strokeWidth="2.5"
        />
        <path
          d={'M' + x(mid) + ' ' + y(mid ** power) + 'V' + y(mid * slope)}
          stroke={blue}
          strokeWidth="3"
        />
        <path
          d={'M' + x(end) + ' ' + y(slope * end) + 'V' + y(0)}
          stroke={muted}
          strokeDasharray="4 4"
        />
        <circle cx={x(end)} cy={y(slope * end)} r="4" fill={blue} />
        <g fontSize="12">
          <text x="25" y="187" fill={muted}>
            0
          </text>
          <text x={x(end)} y="187" textAnchor="middle" fill={muted}>
            {fmt(end)}
          </text>
          <text x="118" y="106" fill={gold}>
            {fmt(slope)}x
          </text>
          <text x="183" y="157" fill={green}>
            {power === 2 ? 'x²' : 'x³'}
          </text>
        </g>
      </Plot>
      <Slider
        min={0.5}
        max={3}
        step={0.25}
        playback={4}
        label="Нахил прямої"
        value={slope}
        onChange={setSlope}
      />
      <Readout
        items={[
          ['Межа b', fmt(end)],
          ['Площа', fmt((slope * end ** 2) / 2 - end ** (power + 1) / (power + 1)), blue],
        ]}
      />
    </>
  );
}

function RotationLab() {
  const [radius, setRadius] = useState(3);
  const [height, setHeight] = useState(3);
  const [disks, setDisks] = useState(10);
  const [cone, setCone] = useState(1);
  const r = radius * 22;
  const width = height * 44;
  const start = (340 - width) / 2;
  const ox = start + width;
  const sum =
    radius * radius * height * (cone ? (4 * disks * disks - 1) / (12 * disks * disks) : 1);
  const slices = Array.from({ length: disks }, (_, i) => {
    const t = (i + 0.5) / disks;
    const value = radius * (cone ? t : 1);
    return (
      <ellipse
        key={i}
        cx={start + width * t}
        cy={101}
        rx={value * 5.5}
        ry={value * 22}
        stroke={blue}
        fill={blue}
        strokeOpacity=".85"
        fillOpacity=".08"
      />
    );
  });
  return (
    <>
      <p>
        Чимало тонких перерізів дають наближення об’єму. Для кожного диска беремо радіус у середині
        смужки.
      </p>
      <Choices
        label="Тіло обертання"
        value={cone}
        onChange={setCone}
        options={[
          { value: 1, label: 'Конус' },
          { value: 0, label: 'Циліндр' },
        ]}
      />
      <Plot description={'Тіло обертання з ' + disks + ' круглими перерізами'}>
        <path d="M12 101H328" stroke={muted} strokeDasharray="4 3" />
        {!cone && <ellipse cx={start} cy="101" rx={r / 4} ry={r} stroke={muted} />}
        {slices}
        <path
          d={
            'M' +
            start +
            ' ' +
            (cone ? 101 : 101 - r) +
            'L' +
            ox +
            ' ' +
            (101 - r) +
            'M' +
            start +
            ' ' +
            (cone ? 101 : 101 + r) +
            'L' +
            ox +
            ' ' +
            (101 + r)
          }
          stroke={gold}
          strokeWidth="2"
        />
        <ellipse cx={ox} cy="101" rx={r / 4} ry={r} stroke={gold} strokeWidth="2" />
        <path d={'M' + ox + ' 101v-' + r} stroke={gold} strokeDasharray="4 2" />
      </Plot>
      <div className="cr-twin">
        <Slider label="Радіус" value={radius} min={1} max={4} onChange={setRadius} />
        <Slider label="Висота" value={height} min={1} max={6} onChange={setHeight} />
      </div>
      <Slider playback={5} label="Перерізи" min={1} max={35} value={disks} onChange={setDisks} />
      <Readout
        items={[
          ['За дисками', fmt(sum) + 'π', blue],
          ['Точний об’єм', fmt((radius * radius * height) / (cone ? 3 : 1)) + 'π', gold],
        ]}
      />
    </>
  );
}

function DerivativeLab({ primitive }: { primitive: boolean }) {
  const [point, setPoint] = useState(1);
  const [offset, setOffset] = useState(1);
  const [mode, setMode] = useState(0);
  const x = (t: number) => 170 + t * 60;
  const y = (v: number) => (primitive ? 135 - v * 19 : mode ? 101 - v * 38 : 164 - v * 25);
  const f = (v: number) => (mode ? Math.sin(v) : v * v + (primitive ? offset : 0));
  const k = mode ? Math.cos(point) : 2 * point;
  const tangent = (v: number) => f(point) + k * (v - point);
  const radius = 1.6;
  return (
    <>
      <p>
        {primitive
          ? 'Переміщуйте параболу вгору й униз. Нахил дотичної за того самого x збережеться.'
          : 'Змініть положення точки й порівняйте кут нахилу дотичної та похідну.'}
      </p>
      {primitive ? null : (
        <Choices
          value={mode}
          label="Графік"
          onChange={setMode}
          options={[
            { value: 0, label: 'x²' },
            { value: 1, label: 'sin x' },
          ]}
        />
      )}
      <Plot
        description={
          'Графік функції та дотична в точці ' + fmt(point) + '. Похідна дорівнює ' + fmt(k)
        }
      >
        <Axes x={x(0)} y={y(0)} />
        {primitive && (
          <path
            d={segmentPath(-2.5, 2.5, x, (t) => y(t * t))}
            stroke={muted}
            strokeDasharray="4 4"
          />
        )}
        <path d={segmentPath(-2.5, 2.5, x, (t) => y(f(t)))} stroke={gold} strokeWidth="2.5" />
        <path
          d={segmentPath(point - radius, point + radius, x, (t) => y(tangent(t)))}
          stroke={blue}
          strokeWidth="2.5"
        />
        <path
          d={'M' + x(point) + ' ' + y(0) + 'V' + y(f(point)) + 'H' + x(0)}
          stroke={grid}
          strokeDasharray="3 2"
        />
        <circle
          cx={x(point)}
          cy={y(f(point))}
          r="5"
          fill={blue}
          stroke="var(--ui-sheet)"
          strokeWidth="1.5"
        />
      </Plot>
      <Slider
        playback={5}
        label="Точка x"
        min={-2}
        max={2}
        step={0.1}
        value={point}
        onChange={setPoint}
      />
      {primitive && (
        <Slider label="Стала C" min={-2} max={2} step={0.5} value={offset} onChange={setOffset} />
      )}
      <Readout
        items={[
          [primitive ? 'F(x)' : 'f(x)', fmt(f(point)), gold],
          ['Нахил', fmt(k), blue],
        ]}
      />
    </>
  );
}

const methods = [
  'Розділити суму',
  'Розкрити дужки',
  'Заміна змінної',
  'Частинами',
  'Знизити степінь',
];
const samples: [string, number, string, string][] = [
  [
    '\\int(2x+\\cos x)\\,dx',
    0,
    'Обидва доданки вже табличні. Можна розділити суму.',
    '\\int2x\\,dx+\\int\\cos x\\,dx',
  ],
  ['\\int x(2x+3)\\,dx', 1, 'Звичайне множення дає два степені.', '\\int(2x^2+3x)\\,dx'],
  [
    '\\int\\frac{2x}{x^2+1}\\,dx',
    2,
    'Чисельник є похідною знаменника.',
    'u=x^2+1,\\quad\\int\\frac{du}u',
  ],
  [
    '\\int x\\sin x\\,dx',
    3,
    'Множник x зникає під час диференціювання. Первісна для sin x добре відома.',
    '-x\\cos x+\\int\\cos x\\,dx',
  ],
  [
    '\\int\\sin^2x\\,dx',
    4,
    'Перейдіть до косинуса подвійного кута.',
    '\\frac12\\int(1-\\cos2x)\\,dx',
  ],
  [
    '\\int 4x^3e^{x^4}\\,dx',
    2,
    'Показник степеня дає потрібний диференціал.',
    'u=x^4,\\quad \\int e^u\\,du',
  ],
  [
    '\\int\\ln x\\,dx',
    3,
    'Запишіть натуральний логарифм як добуток на одиницю. Беремо u = ln x, dv = dx для x > 0.',
    'x\\ln x-\\int dx',
  ],
];

function MethodsLab() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [math, best, why, next] = samples[i];
  return (
    <>
      <p>Оберіть найкоротший перший крок. Можливі й інші шляхи.</p>
      <FitFormula latex={math} displayMode />
      <Choices
        value={picked}
        label="Обрати метод"
        options={methods.map((label, value) => ({ label, value }))}
        onChange={setPicked}
      />
      <div role="status">
        {picked >= 0 && (
          <>
            <p>
              <strong>{picked === best ? 'Вдалий вибір. ' : 'Спробуйте коротший шлях. '}</strong>
              {why}
            </p>
            <FitFormula latex={next} displayMode />
          </>
        )}
      </div>
      <button
        className="ui-btn ui-btn-secondary"
        type="button"
        onClick={() => {
          setI((i + 1) % samples.length);
          setPicked(-1);
        }}
      >
        Інший приклад · {i + 1}/{samples.length}
      </button>
    </>
  );
}

export function CalculusLab({
  type,
}: {
  type: 'integral' | 'area' | 'rotation' | 'tangent' | 'primitive' | 'methods';
}) {
  if (type === 'methods') return <MethodsLab />;
  if (type === 'integral') return <IntegralLab />;
  if (type === 'area') return <AreaLab />;
  if (type === 'rotation') return <RotationLab />;
  return <DerivativeLab primitive={type === 'primitive'} />;
}
