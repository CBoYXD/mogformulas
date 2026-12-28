import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  muted,
  Plot,
  Readout,
  segmentPath,
  Slider,
} from '../../../components/courses/labUi';
import { waveMotion } from '../engine/mechanics';

export function Wave() {
  const [frequency, setFrequency] = useState(2);
  const [phase, setPhase] = useState(0);
  const { wavelength, period, amplitudeAt: f } = waveMotion(frequency, phase);
  return (
    <>
      <p>Швидкість хвилі 12 м/с. Змініть частоту й простежте за відстанню між двома гребенями.</p>
      <Plot description={'Хвиля з довжиною ' + fmt(wavelength) + ' метри'}>
        <path d="M18 102H322" stroke={muted} />
        <path
          d={segmentPath(
            0,
            12,
            (t) => 20 + t * 25,
            (t) => 102 - f(t) * 53,
            240,
          )}
          stroke={blue}
          strokeWidth="2.5"
        />
        <path d={'M20 28h' + 300 / frequency + 'm0 -5v10M20 23V33'} stroke={gold} strokeWidth="2" />
        <circle cx="95" cy={102 - 53 * f(3)} r="5" fill={gold} />
        <g fill={muted} fontSize="11">
          <text x="20" y="180">
            0 м
          </text>
          <text x="287" y="180">
            12 м
          </text>
          <text x={15 + 150 / frequency} y="17" fill={gold}>
            λ
          </text>
        </g>
      </Plot>
      <Slider
        label="Частота"
        value={frequency}
        min={1}
        max={6}
        unit=" Гц"
        onChange={setFrequency}
      />
      <Slider
        playback={3}
        label="Частка циклу"
        value={phase}
        min={0}
        max={1}
        step={0.01}
        onChange={setPhase}
      />
      <Readout
        items={[
          ['Довжина', fmt(wavelength) + ' м', gold],
          ['Період', fmt(period) + ' с', blue],
        ]}
      />
    </>
  );
}
