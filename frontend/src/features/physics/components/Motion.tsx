import { useState } from 'react';
import { blue, fmt, gold, muted, Plot, Readout, Slider } from '../../../components/courses/labUi';
import { acceleratedMotion } from '../engine/mechanics';

export function Motion() {
  const [a, setA] = useState(2);
  const [time, setTime] = useState(4);
  const [v, setV] = useState(2);
  const y = (speed: number) => 130 - speed * 4.8;
  const { speed, displacement } = acceleratedMotion(v, a, time);
  const end = 30 + time * 48;
  return (
    <>
      <p>Дослідіть графік швидкості. Частина під віссю часу віднімається від переміщення.</p>
      <Plot
        description={
          'Проєкція швидкості від ' +
          v +
          ' до ' +
          fmt(speed) +
          ' метрів за секунду за час ' +
          fmt(time)
        }
      >
        <path d="M15 130H323 M30 10V190" stroke={muted} />
        <path
          d={'M30 130V' + y(v) + 'L' + end + ' ' + y(speed) + 'V130Z'}
          fill={blue}
          fillOpacity=".24"
        />
        <path d={'M30 ' + y(v) + 'L' + end + ' ' + y(speed)} stroke={gold} strokeWidth="2.6" />
        <circle cx={end} cy={y(speed)} r="4" fill={gold} />
        <g fontSize="12" fill={muted}>
          <text x="13" y="12">
            v
          </text>
          <text x="323" y="121">
            t
          </text>
          <text x={end} y="146">
            {fmt(time)}
          </text>
        </g>
      </Plot>
      <Slider label="Швидкість на старті" min={0} max={6} unit=" м/с" value={v} onChange={setV} />
      <Slider label="Прискорення" min={-2} max={3} unit=" м/с²" value={a} onChange={setA} />
      <Slider
        playback={5.5}
        label="Час"
        min={0.5}
        max={6}
        step={0.5}
        unit=" с"
        value={time}
        onChange={setTime}
      />
      <Readout
        items={[
          ['Кінцева швидкість', fmt(speed) + ' м/с', gold],
          ['Переміщення', fmt(displacement) + ' м', blue],
        ]}
      />
    </>
  );
}
