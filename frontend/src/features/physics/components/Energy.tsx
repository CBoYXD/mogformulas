import { useState } from 'react';
import { blue, gold, muted, Plot, Readout, Slider } from '../../../components/courses/labUi';
import { fallingBody } from '../engine/mechanics';

export function Energy() {
  const [h, setH] = useState(8);
  const [mass, setMass] = useState(1);
  const { potential, kinetic, total } = fallingBody(mass, h);
  return (
    <>
      <p>Тіло відпустили з висоти 10 м. Опору немає, g ≈ 10 м/с². Змінюйте поточну висоту.</p>
      <Plot
        description={'Потенціальна енергія ' + potential + ', кінетична ' + kinetic + ' джоулів'}
      >
        <path d="M58 20V176 M18 177H112" stroke={muted} strokeDasharray="4 4" />
        <circle cx="58" cy={164 - h * 13.5} r="12" stroke={gold} fill={gold} fillOpacity=".5" />
        <rect x="163" width="36" y={176 - h * 15} height={h * 15} fill={gold} fillOpacity=".75" />
        <rect
          x="214"
          width="36"
          y={26 + h * 15}
          height={(10 - h) * 15}
          fill={blue}
          fillOpacity=".75"
        />
        <rect x="265" width="36" y="26" height={h * 15} fill={gold} fillOpacity=".75" />
        <rect
          x="265"
          width="36"
          y={26 + h * 15}
          height={(10 - h) * 15}
          fill={blue}
          fillOpacity=".75"
        />
        <g fontSize="13" textAnchor="middle" fill={muted}>
          <text x="181" y="193">
            Eп
          </text>
          <text x="232" y="193">
            Eк
          </text>
          <text x="283" y="193">
            E
          </text>
        </g>
      </Plot>
      <Slider label="Поточна висота" min={0} max={10} value={h} unit=" м" onChange={setH} />
      <Slider label="Маса" min={1} max={5} value={mass} unit=" кг" onChange={setMass} />
      <Readout
        items={[
          ['Eп', potential + ' Дж', gold],
          ['Eк', kinetic + ' Дж', blue],
          ['E', total + ' Дж'],
        ]}
      />
    </>
  );
}
