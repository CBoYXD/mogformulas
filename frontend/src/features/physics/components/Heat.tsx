import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  grid,
  muted,
  Plot,
  Readout,
  Slider,
} from '../../../components/courses/labUi';
import { waterHeating } from '../engine/thermal';

export function Heat() {
  const [weight, setWeight] = useState(1);
  const [delta, setDelta] = useState(30);
  const { target, heatKJ } = waterHeating(weight, delta);
  return (
    <>
      <p>
        Нагрійте воду, починаючи від 20 °C. Візьмемо теплоємність 4,2 кДж/(кг·К) і знехтуємо
        втратами.
      </p>
      <Plot description={'Нагрівання води від 20 до ' + target + ' градусів'}>
        <path d="M59 22V167H159V22" stroke={muted} strokeWidth="3" />
        <rect
          x="61"
          y={165 - 46 * weight}
          width="96"
          height={46 * weight}
          fill={blue}
          fillOpacity=".48"
        />
        <path d="M202 26V153" stroke={grid} strokeWidth="13" strokeLinecap="round" />
        <path
          d={'M202 153V' + (154 - 1.25 * target)}
          stroke={gold}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle cx="202" cy="153" r="12" fill={gold} />
        <text x="222" y={159 - 1.25 * target} fill={gold} fontSize="14">
          {target} °C
        </text>
      </Plot>
      <Slider
        label="Маса води"
        value={weight}
        min={0.5}
        max={3}
        step={0.5}
        unit=" кг"
        onChange={setWeight}
      />
      <Slider
        label="Зміна температури"
        value={delta}
        min={0}
        max={75}
        step={5}
        unit=" К"
        onChange={setDelta}
      />
      <Readout
        items={[
          ['Кінцева температура', target + ' °C', gold],
          ['Теплота', fmt(heatKJ) + ' кДж', blue],
        ]}
      />
    </>
  );
}
