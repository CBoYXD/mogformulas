import { useState } from 'react';
import { blue, fmt, gold, green, muted, Plot, Readout, segmentPath, Slider } from './labUi';

const rad = (a: number) => (a * Math.PI) / 180;
const sin = (a: number) => Math.sin(rad(a));
const cos = (a: number) => Math.cos(rad(a));

function Refraction() {
  const [incidence, setIncidence] = useState(30);
  const [index, setIndex] = useState(1.5);
  const exit = Math.asin(sin(incidence) / index);
  return (
    <>
      <p>
        Промінь переходить із повітря до другого середовища. Змініть показник заломлення та кут
        падіння.
      </p>
      <Plot
        description={
          'Кут падіння ' + incidence + '°, кут заломлення ' + fmt((exit * 180) / Math.PI) + '°'
        }
      >
        <rect x="8" y="101" width="324" height="95" fill={blue} fillOpacity=".1" />
        <path d="M8 101H332" stroke={blue} />
        <path d="M170 3V198" stroke={muted} strokeDasharray="5 4" />
        <path
          d={'M' + (170 - 94 * sin(incidence)) + ' ' + (101 - 94 * cos(incidence)) + 'L170 101'}
          stroke={gold}
          strokeWidth="2.6"
        />
        <path
          d={'M170 101l' + 94 * Math.sin(exit) + ' ' + 94 * Math.cos(exit)}
          stroke={green}
          strokeWidth="2.6"
        />
        <path
          d={segmentPath(
            0,
            incidence,
            (t) => 170 - 31 * sin(t),
            (t) => 101 - 31 * cos(t),
          )}
          stroke={gold}
          strokeWidth="2"
        />
        <path
          d={segmentPath(
            0,
            exit,
            (t) => 170 + 35 * Math.sin(t),
            (t) => 101 + 35 * Math.cos(t),
          )}
          stroke={green}
          strokeWidth="2"
        />
        <g fontSize="13">
          <text x="239" y="37" fill={gold}>
            n₁ ≈ 1
          </text>
          <text x="21" y="172" fill={green}>
            n₂ = {fmt(index)}
          </text>
        </g>
      </Plot>
      <Slider
        playback={5}
        label="Кут падіння"
        min={0}
        max={85}
        unit="°"
        value={incidence}
        onChange={setIncidence}
      />
      <Slider label="Показник n₂" min={1} max={2.5} step={0.01} value={index} onChange={setIndex} />
      <Readout
        items={[
          ['Кут падіння', fmt(incidence) + '°', gold],
          ['Кут заломлення', fmt((exit * 180) / Math.PI, 2) + '°', green],
        ]}
      />
    </>
  );
}

function Projectile() {
  const [angle, setAngle] = useState(45);
  const [speed, setSpeed] = useState(10);
  const [time, setTime] = useState(50);
  const flight = (2 * speed * sin(angle)) / 10;
  const reach = speed * cos(angle) * flight;
  const peak = (speed * sin(angle)) ** 2 / 20;
  const x = (t: number) => 19 + speed * cos(angle) * t * 7.35;
  const y = (t: number) => 176 - 7.35 * (speed * sin(angle) * t - 5 * t * t);
  return (
    <>
      <p>
        Без опору повітря при g ≈ 10 м/с². Змініть кут і порівняйте дальність для 30°, 45° та 60°.
      </p>
      <Plot description={'Політ на ' + fmt(reach) + ' м, максимальна висота ' + fmt(peak) + ' м'}>
        <path d="M19 14V176H325" stroke={muted} />
        <path
          d={segmentPath(0, flight, x, y)}
          stroke={blue}
          strokeDasharray="3 4"
          strokeWidth="2"
        />
        <path d={segmentPath(0, (flight * time) / 100, x, y)} stroke={gold} strokeWidth="2.5" />
        <circle cx={x((flight * time) / 100)} cy={y((flight * time) / 100)} fill={gold} r="5" />
        {[0, 10, 20, 30, 40].map((m) => (
          <g key={m}>
            <path d={'M' + (19 + m * 7.35) + ' 176v4'} stroke={muted} />
            <text x={19 + m * 7.35} y="195" textAnchor="middle" fontSize="12" fill={muted}>
              {m}
            </text>
          </g>
        ))}
      </Plot>
      <Slider label="Кут кидка" min={5} max={85} unit="°" value={angle} onChange={setAngle} />
      <Slider
        label="Початкова швидкість"
        min={5}
        max={20}
        unit=" м/с"
        value={speed}
        onChange={setSpeed}
      />
      <Slider
        playback={4}
        label="Час польоту"
        min={0}
        max={100}
        unit="%"
        value={time}
        onChange={setTime}
      />
      <Readout
        items={[
          ['Дальність', fmt(reach, 2) + ' м', blue],
          ['Висота', fmt(peak, 2) + ' м', gold],
          ['Тривалість', fmt(flight, 2) + ' с'],
        ]}
      />
    </>
  );
}

function Angles({ lessonId }: { lessonId: string }) {
  const [a, setA] = useState(45);
  const [b, setB] = useState(30);
  const product = lessonId === 'product-sum';
  const tan = lessonId === 'tan-sum';
  const sum = lessonId === 'sum';
  const x = (t: number) => 170 + 79 * cos(t),
    y = (t: number) => 101 - 79 * sin(t);
  const undef = tan && (a === 90 || b === 90 || (a + b) % 180 === 90);
  const left = sum
    ? cos(a + b)
    : tan
      ? Math.tan(rad(a + b))
      : product
        ? sin(a) * cos(b)
        : sin(a) + sin(b);
  const right = sum
    ? cos(a) * cos(b) - sin(a) * sin(b)
    : tan
      ? (Math.tan(rad(a)) + Math.tan(rad(b))) / (1 - Math.tan(rad(a)) * Math.tan(rad(b)))
      : product
        ? (sin(a + b) + sin(a - b)) / 2
        : 2 * sin((a + b) / 2) * cos((a - b) / 2);
  const angle = product || tan || sum ? a + b : (a + b) / 2;
  return (
    <>
      <p>
        {sum || tan
          ? 'Третій промінь показує суму двох кутів.'
          : product
            ? 'Порівняйте добуток sin a · cos b із півсумою синусів a + b та a − b.'
            : 'Зелений промінь проходить посередині між a і b. Обчисліть добуток за півсумою й піврізницею.'}
      </p>
      <Plot
        description={
          'Кут a ' +
          a +
          '°, кут b ' +
          b +
          '°, ' +
          (sum || tan || product ? 'сума ' : 'півсума ') +
          angle +
          '°'
        }
      >
        <circle cx="170" cy="101" r="79" stroke={muted} />
        <path d="M70 101H270 M170 10V192" stroke={muted} strokeDasharray="3 4" />
        {[a, b, angle].map((v, i) => (
          <g key={i} stroke={[gold, blue, green][i]}>
            <path d={'M170 101L' + x(v) + ' ' + y(v)} strokeWidth="2.5" />
            <circle cx={x(v)} cy={y(v)} r="3.5" fill={[gold, blue, green][i]} />
          </g>
        ))}
        <g fill={gold} fontSize="13">
          <text x="12" y="31">
            a = {a}°
          </text>
          <text x="12" y="54" fill={blue}>
            b = {b}°
          </text>
          <text x="272" y="182" fill={green}>
            {fmt(angle)}°
          </text>
        </g>
      </Plot>
      <Slider playback={6} label="Кут a" min={0} max={180} unit="°" value={a} onChange={setA} />
      <Slider label="Кут b" min={0} max={180} unit="°" value={b} onChange={setB} />
      {undef ? (
        <p>Один із тангенсів не визначений. Змініть кут.</p>
      ) : (
        <Readout
          items={[
            [
              sum ? 'cos(a + b)' : tan ? 'tg(a + b)' : product ? 'Добуток' : 'Сума',
              fmt(left, 5),
              gold,
            ],
            [
              sum || tan ? 'За формулою' : product ? 'Півсума' : 'Через добуток',
              fmt(right, 5),
              green,
            ],
          ]}
        />
      )}
    </>
  );
}

export function AnglePair({ lessonId }: { lessonId: string }) {
  if (lessonId === 'refraction') return <Refraction />;
  if (lessonId === 'projectile') return <Projectile />;
  return <Angles lessonId={lessonId} />;
}
