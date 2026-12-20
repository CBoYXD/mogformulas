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
import { gasPressure } from '../engine/thermal';

export function Gas() {
  const [volume, setVolume] = useState(2);
  const [temperature, setTemperature] = useState(300);
  const pressure = gasPressure(volume, temperature);
  const y = (p: number) => 172 - p * 0.23;
  const x = (v: number) => 149 + v * 38;
  return (
    <>
      <p>
        Змінюйте об’єм і температуру сталої кількості газу. Крива показує залежність тиску від
        об’єму за вибраної температури.
      </p>
      <Plot description={'Ідеальний газ, тиск ' + fmt(pressure) + ' кілопаскалів'}>
        <path d="M25 19V172H114V19" stroke={muted} strokeWidth="2" />
        <rect
          x="26"
          y={171 - 34 * volume}
          width="87"
          height={34 * volume}
          fill={blue}
          fillOpacity=".1"
        />
        <path d={'M23 ' + (170 - 34 * volume) + 'H116'} stroke={gold} strokeWidth="6" />
        {Array.from({ length: 25 }, (_, i) => (
          <circle
            key={i}
            cx={31 + ((i * 43.5) % 77)}
            cy={168 - (((i * 13) % 26) + 2) * volume}
            r="1.65"
            fill={temperature > 300 ? gold : blue}
          />
        ))}
        <path d="M149 12V172H321" stroke={muted} />
        <path
          d={segmentPath(0.5, 4.2, x, (t) => y(gasPressure(t, temperature)))}
          stroke={blue}
          strokeWidth="2.3"
        />
        <path
          d={'M149 ' + y(pressure) + 'H' + x(volume) + 'V172'}
          stroke={grid}
          strokeDasharray="4 4"
        />
        <circle cx={x(volume)} cy={y(pressure)} r="5" fill={gold} />
        <g fill={muted} fontSize="12">
          <text x="132" y="17">
            p
          </text>
          <text x="315" y="189">
            V
          </text>
        </g>
      </Plot>
      <Slider
        label="Об’єм"
        min={0.5}
        max={4}
        step={0.25}
        value={volume}
        onChange={setVolume}
        unit=" л"
      />
      <Slider
        label="Температура"
        min={200}
        max={450}
        step={10}
        value={temperature}
        onChange={setTemperature}
        unit=" К"
      />
      <Readout
        items={[
          ['Тиск', fmt(pressure, 1) + ' кПа', gold],
          ['pV', fmt(pressure * volume, 1) + ' Дж', blue],
        ]}
      />
    </>
  );
}
