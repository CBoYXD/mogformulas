import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  grid,
  muted,
  Plot,
  Readout,
  segmentPath,
  Slider,
} from '../../../components/courses/labUi';
import { heatedResistor } from '../engine/electricity';

export function Resistance() {
  const [delta, setDelta] = useState(25);
  const [initial, setInitial] = useState(10);
  const { resistance, percent } = heatedResistor(initial, delta);
  const x = (t: number) => 43 + t * 2.6,
    y = (v: number) => 168 - v * 5;
  return (
    <>
      <p>Лінійна модель опору металу. Змінюйте нагрівання за коефіцієнта 0,004 К⁻¹.</p>
      <Plot description={'Зміна опору від ' + initial + ' до ' + fmt(resistance) + ' Ом'}>
        <path d="M43 17V168H315" stroke={muted} />
        <path
          d={segmentPath(0, 100, x, (t) => y(heatedResistor(initial, t).resistance))}
          stroke={gold}
          strokeWidth="2.5"
        />
        <path
          d={'M43 ' + y(resistance) + 'H' + x(delta) + 'V168'}
          stroke={grid}
          strokeDasharray="5 3"
        />
        <circle cx={x(delta)} cy={y(resistance)} r="5" fill={blue} />
        <g fill={muted} fontSize="13">
          <text x="26" y="15">
            R
          </text>
          <text x="292" y="188">
            ΔT
          </text>
        </g>
      </Plot>
      <Slider
        label="Початковий опір"
        min={5}
        max={20}
        value={initial}
        unit=" Ом"
        onChange={setInitial}
      />
      <Slider
        label="Зміна температури"
        min={0}
        max={100}
        value={delta}
        step={5}
        unit=" К"
        onChange={setDelta}
      />
      <Readout
        items={[
          ['Опір', fmt(resistance) + ' Ом', gold],
          ['Зростання', fmt(percent) + '%', blue],
        ]}
      />
    </>
  );
}
