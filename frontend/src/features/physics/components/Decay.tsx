import { useState } from 'react';
import { blue, fmt, gold, grid, Plot, Readout, Slider } from '../../../components/courses/labUi';
import { nucleiRemaining } from '../engine/decay';

export function Decay() {
  const [cycles, setCycles] = useState(2);
  const { count: n, percent } = nucleiRemaining(128, cycles);
  return (
    <>
      <p>Почніть зі 128 ядер. Діаграма показує середню кількість ядер, які ще не розпалися.</p>
      <Plot description={'Залишається ' + n + ' зі 128 ядер'}>
        {Array.from({ length: 128 }, (_, i) => (
          <circle
            key={i}
            cx={26 + 19 * (i % 16)}
            cy={31 + 20 * Math.floor(i / 16)}
            r="6.5"
            fill={(i * 37) % 128 < n ? gold : grid}
          />
        ))}
      </Plot>
      <Slider
        playback={5.6}
        label="Періоди напіврозпаду"
        min={0}
        max={7}
        value={cycles}
        onChange={setCycles}
      />
      <Readout
        items={[
          ['Залишилося', fmt(n), gold],
          ['Частка', fmt(percent, 2) + '%', blue],
        ]}
      />
    </>
  );
}
