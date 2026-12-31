import { useState } from 'react';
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

function Tiles() {
  const [a, setA] = useState(4);
  const [b, setB] = useState(2);
  const total = a + b;
  const u = (160 * a) / total,
    v = 160 - u;
  return (
    <>
      <p>Змінюйте сторону кожного квадрата та порахуйте площу двох прямокутників.</p>
      <Plot
        description={
          'Квадрат зі стороною ' + total + ' поділено на дві квадратні частини й два прямокутники'
        }
      >
        <g transform="translate(90 27)" fillOpacity=".18">
          <rect width={u} height={u} stroke={gold} fill={gold} />
          <rect x={u} width={v} height={u} stroke={blue} fill={blue} />
          <rect y={u} width={u} height={v} stroke={blue} fill={blue} />
          <rect x={u} y={u} width={v} height={v} stroke={green} fill={green} />
          <g textAnchor="middle" fontSize="13" fillOpacity="1">
            <text x={u / 2} y="-9" fill={gold}>
              a
            </text>
            <text x={u + v / 2} y="-9" fill={green}>
              b
            </text>
            <text x="-15" y={u / 2 + 5} fill={gold}>
              a
            </text>
            <text x="-15" y={u + v / 2 + 5} fill={green}>
              b
            </text>
            <text x={u / 2} y={u / 2 + 5} fill={gold}>
              {a * a}
            </text>
            <text x={u + v / 2} y={u / 2 + 5} fill={blue}>
              {a * b}
            </text>
            <text x={u / 2} y={u + v / 2 + 5} fill={blue}>
              {a * b}
            </text>
            <text x={u + v / 2} y={u + v / 2 + 5} fill={green}>
              {b * b}
            </text>
          </g>
        </g>
      </Plot>
      <div className="cr-twin">
        <Slider label="a" value={a} min={1} max={7} onChange={setA} />
        <Slider label="b" value={b} min={1} max={7} onChange={setB} />
      </div>
      <Readout
        items={[
          ['a² + b²', fmt(a * a + b * b), gold],
          ['2ab', fmt(2 * a * b), blue],
          ['(a + b)²', fmt(total ** 2)],
        ]}
      />
    </>
  );
}

function Graph({ kind }: { kind: 'quadratic' | 'line' }) {
  const quadratic = kind === 'quadratic';
  const [a, setA] = useState(1);
  const [b, setB] = useState(quadratic ? -2 : 2);
  const [c, setC] = useState(-3);
  const quadraticActive = quadratic && a !== 0;
  const D = b * b - 4 * a * c;
  const f = (v: number) => (quadratic ? a * v * v : 0) + b * v + c;
  const roots = quadraticActive
    ? D > 0
      ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)]
      : D === 0
        ? [-b / (2 * a)]
        : []
    : b !== 0
      ? [-c / b]
      : [];
  const range = Math.max(5, ...roots.map((t) => Math.ceil(Math.abs(t)) + 0.5));
  const x = (v: number) => 170 + (v * 151) / range,
    y = (v: number) => 101 - (v * 88) / range;
  const vertex = quadraticActive ? -b / (2 * a) : 0;
  return (
    <>
      <p>
        {quadratic
          ? 'Змінюйте коефіцієнти y = ax² + bx + c. Знайдіть момент, коли корені збігаються.'
          : 'Для y = kx + b змінюйте нахил та висоту перетину з віссю y.'}
      </p>
      <Plot
        description={'Графік функції. ' + (quadraticActive ? 'Дискримінант ' + D : 'Нахил ' + b)}
      >
        {Array.from({ length: 2 * Math.floor(range) + 1 }, (_, i) => i - Math.floor(range)).map(
          (t) => (
            <path
              key={t}
              d={'M' + x(t) + ' 8V194 M12 ' + y(t) + 'H328'}
              stroke={t === 0 ? muted : grid}
              strokeWidth={t === 0 ? 1 : 0.65}
            />
          ),
        )}
        <path
          d={segmentPath(-range, range, x, (t) => y(f(t)), 200)}
          stroke={gold}
          strokeWidth="2.4"
        />
        {quadraticActive && (
          <>
            <path d={'M' + x(vertex) + ' 8V194'} stroke={blue} strokeDasharray="3 4" />
            <circle cx={x(vertex)} cy={y(f(vertex))} r="4" fill={blue} />
          </>
        )}
        {!quadraticActive && <circle cx={x(0)} cy={y(c)} r="4" fill={blue} />}
        {roots.map((t) => (
          <circle key={t} cx={x(t)} cy={y(0)} r="5" fill={green} />
        ))}
        <g fill={muted} fontSize="12">
          <text x="329" y="96">
            x
          </text>
          <text x="157" y="11">
            y
          </text>
          <text x={x(1)} y="118">
            1
          </text>
        </g>
      </Plot>
      {quadratic && <Slider label="a" value={a} min={-3} max={3} onChange={setA} />}
      <div className="cr-twin">
        <Slider label={quadratic ? 'b' : 'k'} value={b} min={-5} max={5} onChange={setB} />
        <Slider label={quadratic ? 'c' : 'b'} value={c} min={-5} max={5} onChange={setC} />
      </div>
      <Readout
        items={[
          quadraticActive ? ['D', fmt(D), gold] : ['Нахил', fmt(b), gold],
          quadraticActive
            ? ['Вершина', '(' + fmt(vertex) + '; ' + fmt(f(vertex)) + ')', blue]
            : ['y(0)', fmt(c), blue],
          [
            'Нулі',
            roots.length
              ? roots.map((t) => fmt(t)).join(' і ')
              : !quadraticActive && b === 0 && c === 0
                ? 'усі x'
                : 'немає',
            green,
          ],
        ]}
      />
    </>
  );
}

function Logarithm() {
  const [base, setBase] = useState(2);
  const [argument, setArgument] = useState(2);
  const log = (x: number) => Math.log(x) / Math.log(base);
  const X = (x: number) => 32 + x * 36;
  const Y = (y: number) => 101 - y * 21;
  return (
    <>
      <p>Виберіть основу й пересуньте точку від 1 до 4. Крива піднімається чи опускається?</p>
      <Choices
        label="Основа a"
        value={base}
        onChange={setBase}
        options={[0.5, 2, 3, 5, 10].map((value) => ({ value, label: 'a = ' + fmt(value) }))}
      />
      <Plot description={'Графік логарифма за основою ' + fmt(base)}>
        <path d="M18 101H333M32 10V194" stroke={muted} />
        <g fill={muted} fontSize="12">
          <text x="325" y="94">
            x
          </text>
          <text x="39" y="13">
            y
          </text>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <g key={i}>
              <path d={`M${X(i)} 98v6`} stroke={muted} />
              <text x={X(i)} y="117" textAnchor="middle">
                {i}
              </text>
            </g>
          ))}
          {[-4, -3, -2, -1, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <path d={`M32 ${Y(i)}H320`} stroke={grid} strokeDasharray="4 5" />
              <text x="24" y={Y(i) + 4} textAnchor="end">
                {i}
              </text>
            </g>
          ))}
        </g>
        <path
          d={segmentPath(
            -4,
            Math.log2(8),
            (t) => X(2 ** t),
            (t) => Y(log(2 ** t)),
            160,
          )}
          stroke={blue}
          strokeWidth="2.6"
        />
        <circle cx={X(1)} cy={Y(0)} r="4" fill={blue} />
        <path
          d={`M32 ${Y(log(argument))}H${X(argument)}V101`}
          stroke={gold}
          strokeDasharray="4 3"
        />
        <circle cx={X(argument)} cy={Y(log(argument))} r="5" fill={gold} />
      </Plot>
      <Slider
        label="Аргумент x"
        min={0.125}
        max={8}
        step={0.125}
        value={argument}
        onChange={setArgument}
      />
      <Readout
        items={[
          ['Основа', fmt(base)],
          ['Логарифм', fmt(log(argument)), gold],
        ]}
      />
      <p>
        {base > 1
          ? 'Основа більша за 1. Зі зростанням x логарифм зростає.'
          : 'Основа між 0 і 1. Зі зростанням x логарифм спадає.'}{' '}
        Усі криві проходять через (1, 0), бо будь-яка додатна основа в нульовому степені дає 1.
      </p>
    </>
  );
}

function Power() {
  const [base, setBase] = useState(2);
  const [n, setN] = useState(3);
  const x = (v: number) => 170 + v * 35;
  const y = (v: number) => 172 - v * 18;
  const result = base ** n;
  const clicked = base > 1;
  const curveStart = clicked ? -4 : Math.max(-4, -Math.log(9) / Math.log(1 / base));
  const curveEnd = clicked ? Math.min(4, Math.log(9) / Math.log(base)) : 4;
  return (
    <>
      <p>Додайте одиницю до показника n та простежте, у скільки разів зміниться результат aⁿ.</p>
      <Choices
        label="Основа a"
        value={base}
        onChange={setBase}
        options={[0.5, 2, 3, 5, 10].map((v) => ({ value: v, label: 'a = ' + fmt(v) }))}
      />
      <Plot description={'Показникова функція з основою ' + fmt(base)}>
        <path d="M12 172H327M170 12V190" stroke={muted} />
        <path d="M12 154H327" stroke={grid} strokeDasharray="4 4" />
        <path
          d={segmentPath(curveStart, curveEnd, x, (t) => y(base ** t))}
          stroke={gold}
          strokeWidth="2.4"
        />
        {result <= 9 && (
          <>
            <path
              d={'M170 ' + y(result) + 'H' + x(n) + 'V172'}
              stroke={blue}
              strokeDasharray="4 3"
            />
            <circle cx={x(n)} cy={y(result)} fill={blue} r="5" />
          </>
        )}
        <g fill={muted} fontSize="12">
          <text x="324" y="167">
            n
          </text>
          <text x="150" y="150">
            1
          </text>
          {[-4, -2, 0, 2, 4].map((t) => (
            <text key={t} x={x(t)} y="188" textAnchor="middle">
              {t}
            </text>
          ))}
        </g>
      </Plot>
      <Slider label="Показник n" value={n} min={-4} max={4} onChange={setN} />
      <Readout
        items={[
          [fmt(base) + ' у степені ' + fmt(n), fmt(result, 6), gold],
          ['Логарифм результату', fmt(n), blue],
        ]}
      />
      {result > 9 && <p>Значення вище за видиму частину графіка.</p>}
    </>
  );
}

function NumberLine({ intervals }: { intervals: boolean }) {
  const [value, setValue] = useState(-3);
  const x = (t: number) => 170 + t * 23;
  const allowed = value !== -1;
  return (
    <>
      <p>
        {intervals
          ? 'Дослідіть знак (x − 2)/(x + 1). Поставте точку на −1 і 2.'
          : 'Рухайте точку по прямій. Довжина відрізка до нуля дорівнює модулю.'}
      </p>
      <svg
        className="cr-plot"
        role="img"
        aria-label={'Числова пряма. x = ' + fmt(value)}
        viewBox="0 0 340 108"
        fill="none"
      >
        <path d="M15 56H325" stroke={muted} />
        {intervals ? (
          <>
            <path d={'M15 56H' + x(-1) + ' M' + x(2) + ' 56H325'} stroke={green} strokeWidth="4" />
            <path d={'M' + x(-1) + ' 56H' + x(2)} stroke={gold} strokeWidth="4" />
            {[-1, 2].map((v) => (
              <circle key={v} cx={x(v)} cy="56" r="5" stroke={muted} fill="var(--ui-sheet)" />
            ))}
          </>
        ) : (
          <path d={'M170 56H' + x(value)} stroke={blue} strokeWidth="4" />
        )}
        {Array.from({ length: 13 }, (_, i) => i - 6).map((t) => (
          <g key={t}>
            <path d={'M' + x(t) + ' 51v10'} stroke={muted} />
            <text x={x(t)} y="81" textAnchor="middle" fontSize="12" fill={muted}>
              {t}
            </text>
          </g>
        ))}
        <circle cx={x(value)} cy="56" r="5" fill={gold} />
        <text x={x(value)} y="38" fontSize="13" textAnchor="middle" fill={gold}>
          {fmt(value)}
        </text>
      </svg>
      <Slider label="x" value={value} min={-6} max={6} step={0.5} onChange={setValue} />
      <Readout
        items={
          intervals
            ? [
                ['Чисельник', fmt(value - 2)],
                ['Знаменник', fmt(value + 1)],
                [
                  'Дріб',
                  allowed ? fmt((value - 2) / (value + 1)) : 'не існує',
                  value < -1 || value > 2 ? green : gold,
                ],
              ]
            : [
                ['|x|', fmt(Math.abs(value)), blue],
                ['x²', fmt(value ** 2)],
                ['√(x²)', fmt(Math.abs(value)), gold],
              ]
        }
      />
    </>
  );
}

function Sequence({ geometric }: { geometric: boolean }) {
  const [isGeometric, setGeometric] = useState(Number(geometric));
  const [initial, setInitial] = useState(2);
  const [step, setStep] = useState(2);
  const values = Array.from({ length: 6 }, (_, i) =>
    isGeometric ? initial * step ** i : initial + step * i,
  );
  const max = Math.max(...values);
  return (
    <>
      <p>Порівняйте шість перших членів при сталому додаванні та множенні.</p>
      <Choices
        label="Вид прогресії"
        value={isGeometric}
        onChange={setGeometric}
        options={[
          { value: 0, label: 'Арифметична' },
          { value: 1, label: 'Геометрична' },
        ]}
      />
      <Plot description={'Члени прогресії ' + values.map((v) => fmt(v, 5)).join('; ')}>
        {values.map((v, i) => {
          const height = Math.max(1, (140 * v) / max);
          return (
            <g key={i}>
              <rect
                x={13 + i * 54}
                y={172 - height}
                height={height}
                width="44"
                rx="3"
                fill={isGeometric ? blue : gold}
                fillOpacity=".55"
              />
              <text
                x={35 + i * 54}
                y={162 - height}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
              >
                {fmt(v, 3)}
              </text>
              <text x={35 + i * 54} y="190" textAnchor="middle" fontSize="12" fill={muted}>
                {i + 1}
              </text>
            </g>
          );
        })}
      </Plot>
      <Slider label="Перший член" min={1} max={5} value={initial} onChange={setInitial} />
      <Slider
        label={isGeometric ? 'Знаменник q' : 'Різниця d'}
        min={0.5}
        max={3}
        step={0.5}
        value={step}
        onChange={setStep}
      />
      <Readout
        items={[
          ['Шостий член', fmt(values[5], 5), blue],
          [
            'Сума шести',
            fmt(
              values.reduce((a, b) => a + b, 0),
              5,
            ),
            gold,
          ],
        ]}
      />
    </>
  );
}

function Probability() {
  const [hist, setHist] = useState([0, 0, 0, 0, 0, 0]);
  const n = hist.reduce((a, b) => a + b, 0);
  const even = hist[1] + hist[3] + hist[5];
  const roll = (count: number) => {
    const next = [...hist];
    for (let i = 0; i < count; i++) next[Math.floor(Math.random() * 6)]++;
    setHist(next);
  };
  const max = Math.max(1, ...hist);
  return (
    <>
      <p>Кидайте чесний кубик. Блакитний колір позначає парні числа. Як змінюється частота?</p>
      <Plot description={'Випробувань ' + n + ', парних випадків ' + even}>
        {hist.map((v, i) => {
          const height = (130 * v) / max;
          return (
            <g key={i}>
              <rect
                x={17 + i * 53}
                y={170 - height}
                width="42"
                height={height}
                rx="3"
                fill={i % 2 === 1 ? blue : muted}
                fillOpacity=".65"
              />
              <text
                x={38 + i * 53}
                y={162 - height}
                fontSize="12"
                fill="currentColor"
                textAnchor="middle"
              >
                {v}
              </text>
              <text
                x={38 + i * 53}
                y="190"
                fontSize="13"
                fill={i % 2 === 1 ? blue : muted}
                textAnchor="middle"
              >
                {i + 1}
              </text>
            </g>
          );
        })}
        <path d="M15 170H328" stroke={muted} />
      </Plot>
      <div className="cr-choices">
        {[1, 100, 1000].map((v) => (
          <button type="button" key={v} onClick={() => roll(v)}>
            +{v}
          </button>
        ))}
        <button type="button" onClick={() => setHist([0, 0, 0, 0, 0, 0])}>
          Скинути
        </button>
      </div>
      <Readout
        items={[
          ['Кидки', String(n)],
          ['Частота', n ? fmt((100 * even) / n, 2) + '%' : '—', blue],
          ['Імовірність', '50%', gold],
        ]}
      />
    </>
  );
}

export type AlgebraDiagram =
  'tiles' | 'powers' | 'log' | 'line' | 'quadratic' | 'sequence' | 'numberLine' | 'probability';

export function AlgebraLab({ type, lessonId }: { type: AlgebraDiagram; lessonId: string }) {
  switch (type) {
    case 'tiles':
      return <Tiles />;
    case 'log':
      return <Logarithm />;
    case 'powers':
      return <Power />;
    case 'quadratic':
    case 'line':
      return <Graph kind={type} />;
    case 'sequence':
      return <Sequence geometric={lessonId === 'geometric'} />;
    case 'numberLine':
      return <NumberLine intervals={lessonId === 'intervals'} />;
    case 'probability':
      return <Probability />;
  }
}
