import { useState, type PointerEvent } from 'react';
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

function Triangle({ projection }: { projection: boolean }) {
  const [width, setWidth] = useState(4);
  const [height, setHeight] = useState(3);
  const size = Math.min(235 / width, 128 / height);
  const w = width * size,
    h = height * size;
  const x = 170 - w / 2,
    y = 96 + h / 2;
  const angle = Math.atan2(height, width);
  const length = Math.hypot(width, height);
  return (
    <>
      <p>
        {projection
          ? 'Зелена вертикаль показує висоту. Блакитна проєкція лежить у горизонтальній площині.'
          : 'Змінюйте катети. Порівняйте кут при основі та відношення сторін.'}
      </p>
      <Plot
        description={
          'Прямокутний трикутник з катетами ' +
          width +
          ' і ' +
          height +
          ', гіпотенуза ' +
          fmt(length)
        }
      >
        {projection && (
          <path
            d={'M' + (x - 15) + ' ' + (y + 17) + 'l32 -34h' + (w + 30) + 'l-32 34Z'}
            fill={blue}
            fillOpacity=".1"
            stroke={blue}
            strokeOpacity=".5"
          />
        )}
        <path
          d={'M' + x + ' ' + y + 'h' + w + 'v-' + h + 'Z'}
          fill={gold}
          fillOpacity=".07"
          stroke={gold}
          strokeWidth="2.6"
        />
        <path d={'M' + x + ' ' + y + 'h' + w} stroke={blue} strokeWidth="3" />
        <path d={'M' + (x + w) + ' ' + y + 'v-' + h} stroke={green} strokeWidth="3" />
        <path d={'M' + (x + w - 11) + ' ' + y + 'v-11h11'} stroke={muted} />
        <path
          d={segmentPath(
            0,
            angle,
            (t) => x + 19 * Math.cos(t),
            (t) => y - 19 * Math.sin(t),
            30,
          )}
          stroke={gold}
          strokeWidth="1.8"
        />
        <g fontSize="13" textAnchor="middle">
          <text x={x - 12} y={y + 3} fill={gold}>
            α
          </text>
          <text x="170" y={y + 21} fill={blue}>
            {projection ? 'p' : 'b'} = {width}
          </text>
          <text x={x + w + 17} y="100" fill={green}>
            {height}
          </text>
          <text
            x="150"
            y="81"
            fill={gold}
            transform={'rotate(' + (-angle * 180) / Math.PI + ' 170 96)'}
          >
            {fmt(length, 2)}
          </text>
        </g>
      </Plot>
      <div className="cr-twin">
        <Slider
          label={projection ? 'Проєкція p' : 'Катет b'}
          value={width}
          min={1}
          max={8}
          onChange={setWidth}
        />
        <Slider
          label={projection ? 'Висота h' : 'Катет a'}
          value={height}
          min={1}
          max={8}
          onChange={setHeight}
        />
      </div>
      <Readout
        items={[
          ['Кут α', fmt((angle * 180) / Math.PI, 1) + '°', gold],
          ['Площа', fmt((width * height) / 2)],
          ['Довжина', fmt(length)],
        ]}
      />
      <Readout
        items={[
          ['sin α', fmt(height / length), green],
          ['cos α', fmt(width / length), blue],
          ['tg α', fmt(height / width)],
        ]}
      />
    </>
  );
}

function Sector({ lessonId }: { lessonId: string }) {
  const [a, setA] = useState(70);
  const [radius, setRadius] = useState(4);
  const adjacent = lessonId === 'adjacent';
  const chord = lessonId === 'tangent';
  const r = adjacent ? 80 : 38 + 8 * radius;
  const phi = (a * Math.PI) / 180;
  const x = (t: number) => 170 + r * Math.cos(t),
    y = (t: number) => 101 - r * Math.sin(t);
  const other = (phi + 2 * Math.PI) / 2;
  return (
    <>
      <p>
        {adjacent
          ? 'Змініть один кут. Слідкуйте за суміжним та вертикальним.'
          : chord
            ? 'Порівняйте вписаний блакитний кут і центральний кут, що спираються на одну дугу.'
            : 'Змініть радіус і кут. Порівняйте довжину дуги й площу сектора.'}
      </p>
      <Plot description={'Центральний кут ' + a + '°'}>
        <circle
          cx="170"
          cy="101"
          r={r}
          stroke={muted}
          strokeDasharray={adjacent ? '4 4' : undefined}
        />
        <path
          d={segmentPath(0, phi, x, y) + 'L170 101Z'}
          fill={gold}
          fillOpacity=".2"
          stroke={gold}
          strokeWidth="2"
        />
        {adjacent ? (
          <>
            <path
              d={segmentPath(phi, Math.PI, x, y) + 'L170 101Z'}
              fill={blue}
              fillOpacity=".17"
              stroke={blue}
              strokeWidth="1.5"
            />
            <path
              d={segmentPath(Math.PI, Math.PI + phi, x, y) + 'L170 101Z'}
              fill={gold}
              fillOpacity=".1"
              stroke={gold}
            />
          </>
        ) : chord ? (
          <>
            <path
              d={'M' + x(0) + ' 101 L' + x(other) + ' ' + y(other) + ' L' + x(phi) + ' ' + y(phi)}
              stroke={blue}
              strokeWidth="2.5"
            />
            <circle cx={x(other)} cy={y(other)} r="4" fill={blue} />
          </>
        ) : null}
        <circle cx="170" cy="101" r="3" fill={gold} />
        <text x="294" y="104" fontSize="13" textAnchor="middle" fill={gold}>
          {a}°
        </text>
      </Plot>
      <Slider
        playback={8}
        label="Кут"
        min={5}
        max={adjacent ? 175 : chord ? 350 : 360}
        step={5}
        value={a}
        onChange={setA}
        unit="°"
      />
      {adjacent ? (
        <Readout
          items={[
            ['Суміжний', fmt(180 - a) + '°', blue],
            ['Вертикальний', a + '°', gold],
          ]}
        />
      ) : chord ? (
        <Readout
          items={[
            ['Центральний', a + '°', gold],
            ['Вписаний', fmt(a / 2) + '°', blue],
          ]}
        />
      ) : (
        <>
          <Slider label="Радіус" min={1} max={6} value={radius} onChange={setRadius} />
          <Readout
            items={[
              ['Частка', fmt(a / 3.6, 1) + '%'],
              ['Дуга', fmt(phi * radius), gold],
              ['Площа', fmt((phi * radius ** 2) / 2), blue],
            ]}
          />
        </>
      )}
    </>
  );
}

function Polygon() {
  const [a, setA] = useState(7);
  const [b, setB] = useState(4);
  const [h, setH] = useState(3);
  return (
    <>
      <p>
        Порівняйте довжину середньої лінії й основ. Для рівних основ фігура перетвориться на
        паралелограм.
      </p>
      <Plot description={'Чотирикутник з основами ' + a + ' та ' + b + ', висота ' + h}>
        <path
          d={
            'M' +
            (156 - 14 * a) +
            ' 170h' +
            28 * a +
            'L' +
            (182 + 14 * b) +
            ' ' +
            (170 - 24 * h) +
            'h-' +
            28 * b +
            'Z'
          }
          stroke={gold}
          strokeWidth="2"
          fill={gold}
          fillOpacity=".09"
        />
        <path d={'M170 170v-' + 24 * h + ' M170 160h10v10'} stroke={green} strokeDasharray="3 2" />
        <path
          d={'M' + (169 - 7 * (a + b)) + ' ' + (170 - 12 * h) + 'h' + 14 * (a + b)}
          stroke={blue}
          strokeWidth="2.5"
        />
        <g fontSize="13" textAnchor="middle">
          <text x="156" y="190" fill={gold}>
            {a}
          </text>
          <text x="182" y={162 - 24 * h} fill={gold}>
            {b}
          </text>
          <text x="205" y={163 - 12 * h} fill={blue}>
            {fmt((a + b) / 2)}
          </text>
        </g>
      </Plot>
      <div className="cr-twin">
        <Slider label="Основа a" value={a} min={2} max={9} onChange={setA} />
        <Slider label="Основа b" value={b} min={2} max={9} onChange={setB} />
      </div>
      <Slider label="Висота" min={1} max={6} value={h} onChange={setH} />
      <Readout
        items={[
          ['Середня лінія', fmt((a + b) / 2), blue],
          ['Площа', fmt(((a + b) * h) / 2), gold],
        ]}
      />
    </>
  );
}

function Vectors({ transform }: { transform: boolean }) {
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [mode, setMode] = useState(0);
  const [u, v] = transform
    ? [
        [a, -b],
        [-a, b],
        [-b, a],
        [-a, -b],
      ][mode]
    : [2, -1];
  const x = (t: number) => 170 + 21 * t;
  const y = (t: number) => 101 - 21 * t;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const mat = e.currentTarget.getScreenCTM();
    if (!mat) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(mat.inverse());
    setA(Math.min(4, Math.max(-4, Math.round((p.x - 170) / 21))));
    setB(Math.min(4, Math.max(-4, Math.round((101 - p.y) / 21))));
  };
  const angle = (Math.atan2(-b, a) * 180) / Math.PI;
  return (
    <>
      <p>
        Перетягніть золоту точку.{' '}
        {transform
          ? 'Блакитна позначає результат перетворення.'
          : 'Другий вектор фіксований. Доберіть координати, за яких добуток дорівнює нулю.'}
      </p>
      <svg
        viewBox="0 0 340 202"
        fill="none"
        role="img"
        className="cr-plot cr-draggable"
        aria-label={'Вектори (' + a + ', ' + b + ') та (' + u + ', ' + v + ')'}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
        }}
      >
        {Array.from({ length: 9 }, (_, i) => i - 4).map((t) => (
          <path
            key={t}
            d={'M' + x(t) + ' 8V194 M77 ' + y(t) + 'H263'}
            stroke={t === 0 ? muted : grid}
          />
        ))}
        <path d={'M170 101L' + x(u) + ' ' + y(v)} stroke={blue} strokeWidth="2.5" />
        <circle cx={x(u)} cy={y(v)} r="4" fill={blue} />
        <path d={'M170 101L' + x(a) + ' ' + y(b)} stroke={gold} strokeWidth="2.5" />
        {!!(a || b) && (
          <path
            d="M-10 -5L0 0L-10 5"
            transform={'translate(' + x(a) + ',' + y(b) + ') rotate(' + angle + ')'}
            stroke={gold}
            strokeWidth="2"
          />
        )}
        <circle cx={x(a)} cy={y(b)} r="10" fill={gold} fillOpacity=".18" />
        <g fill={muted} fontSize="12">
          <text x="267" y="104">
            x
          </text>
          <text x="153" y="11">
            y
          </text>
        </g>
      </svg>
      {transform && (
        <Choices
          label="Перетворення"
          value={mode}
          onChange={setMode}
          options={['Відбиття Ox', 'Відбиття Oy', 'Поворот 90°', 'Відбиття в O'].map(
            (label, value) => ({ label, value }),
          )}
        />
      )}
      <div className="cr-twin">
        <Slider label="x" min={-4} max={4} value={a} onChange={setA} />
        <Slider label="y" min={-4} max={4} value={b} onChange={setB} />
      </div>
      <Readout
        items={
          transform
            ? [
                ['Точка', '(' + a + '; ' + b + ')', gold],
                ['Образ', '(' + u + '; ' + v + ')', blue],
              ]
            : [
                ['Довжина', fmt(Math.hypot(a, b)), gold],
                ['Вектор b', '(2; −1)', blue],
                ['Добуток', fmt(a * u + b * v), green],
              ]
        }
      />
    </>
  );
}

function Solid({ pyramid }: { pyramid: boolean }) {
  const [ratio, setRatio] = useState(0.5);
  const [isPyramid, setPyramid] = useState(Number(pyramid));
  const [turn, setTurn] = useState(28);
  const angle = (turn * Math.PI) / 180;
  // Orthographic projection of square sections of a prism or a pyramid.
  const corners = (t: number) => {
    const radius = isPyramid ? t : 1;
    return [-1, 1].flatMap((z, i) =>
      (i ? [1, -1] : [-1, 1]).map((x) => {
        const x2 = (x * Math.cos(angle) + z * Math.sin(angle)) * radius;
        const z2 = (z * Math.cos(angle) - x * Math.sin(angle)) * radius;
        return [170 + x2 * 65, 47 + 108 * t + z2 * 26];
      }),
    );
  };
  const base = corners(1);
  const top = corners(0);
  const cut = corners(ratio);
  return (
    <>
      <p>
        Обертайте тіло та рухайте площину перерізу паралельно до основи. Площа основи дорівнює 16.
      </p>
      <Choices
        value={isPyramid}
        label="Тіло"
        onChange={setPyramid}
        options={[
          { value: 0, label: 'Призма' },
          { value: 1, label: 'Піраміда' },
        ]}
      />
      <Plot
        description={'Переріз паралельно до основи на ' + fmt(ratio * 100) + '% висоти від верху'}
      >
        <polygon
          points={base.join(' ')}
          fill={gold}
          fillOpacity=".12"
          stroke={gold}
          strokeWidth="1.6"
        />
        <polygon points={top.join(' ')} stroke={gold} strokeWidth="1.6" />
        {base.map(([x, y], i) => (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={top[i][0]}
            y2={top[i][1]}
            stroke={gold}
            strokeWidth="1.5"
          />
        ))}
        <polygon
          points={cut.join(' ')}
          fill={blue}
          fillOpacity=".35"
          stroke={blue}
          strokeWidth="2.7"
        />
        <path d="M170 47V155" stroke={muted} strokeDasharray="4 3" />
      </Plot>
      <Slider
        playback={6}
        label="Поворот"
        value={turn}
        min={0}
        max={180}
        unit="°"
        onChange={setTurn}
      />
      <Slider
        label="Від верху"
        value={ratio * 100}
        min={5}
        max={100}
        step={5}
        unit="%"
        onChange={(v) => setRatio(v / 100)}
      />
      <Readout
        items={[
          ['Площа перерізу', fmt(isPyramid ? 16 * ratio ** 2 : 16), blue],
          ['Площа основи', '16', gold],
        ]}
      />
    </>
  );
}

export type GeometryDiagram =
  'triangle' | 'projection' | 'sector' | 'polygon' | 'vectors' | 'transform' | 'solid';

export function GeometryLab({ type, lessonId }: { type: GeometryDiagram; lessonId: string }) {
  switch (type) {
    case 'triangle':
    case 'projection':
      return <Triangle projection={type === 'projection'} />;
    case 'sector':
      return <Sector lessonId={lessonId} />;
    case 'vectors':
    case 'transform':
      return <Vectors transform={type === 'transform'} />;
    case 'polygon':
      return <Polygon />;
    case 'solid':
      return <Solid pyramid={lessonId === 'pyramid'} />;
  }
}
