import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  green,
  Plot,
  Readout,
  segmentPath,
  Slider,
} from '../../../components/courses/labUi';
import { fieldProjection } from '../engine/electricity';

export function Magnetic({ force }: { force: boolean }) {
  const [angle, setAngle] = useState(45);
  const { radians: a, fraction } = fieldProjection(angle, force);
  const x = 170 + 79 * Math.cos(a),
    y = 101 - 79 * Math.sin(a);
  return (
    <>
      <p>
        {force
          ? 'Магнітне поле горизонтальне. Повертайте вектор швидкості та порівнюйте модуль сили з найбільшим.'
          : 'Поле горизонтальне. Поверніть нормаль до рамки й дослідіть знак потоку.'}
      </p>
      <Plot description={'Кут із полем ' + angle + ' градусів'}>
        {[31, 66, 101, 136, 171].map((v) => (
          <path key={v} d={'M20 ' + v + 'H314l-7 -5m0 10l7 -5'} stroke={blue} strokeOpacity=".5" />
        ))}
        {!force && (
          <path
            d="M170 22V180"
            transform={'rotate(' + -angle + ' 170 101)'}
            stroke={green}
            strokeWidth="5"
          />
        )}
        <path
          d={segmentPath(
            0,
            a,
            (t) => 170 + 26 * Math.cos(t),
            (t) => 101 - 26 * Math.sin(t),
          )}
          stroke={gold}
          strokeWidth="2"
        />
        <path d={'M170 101L' + x + ' ' + y} stroke={gold} strokeWidth="3" />
        <path
          d="M-9 -6L0 0L-9 6"
          transform={'translate(' + x + ',' + y + ') rotate(' + -angle + ')'}
          stroke={gold}
          strokeWidth="2"
        />
        <g fontSize="14">
          <text x="305" y="23" fill={blue}>
            B
          </text>
          <text x={x - 5} y={y - 9} fill={gold}>
            {force ? 'v' : 'n'}
          </text>
        </g>
      </Plot>
      <Slider
        playback={5}
        label="Кут α"
        min={0}
        max={180}
        value={angle}
        unit="°"
        onChange={setAngle}
      />
      <Readout
        items={[
          [force ? 'sin α' : 'cos α', fmt(fraction), blue],
          [force ? 'Частка сили' : 'Частка потоку', fmt(100 * fraction, 1) + '%', gold],
        ]}
      />
    </>
  );
}
