import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  green,
  muted,
  Plot,
  Readout,
  Slider,
} from '../../../components/courses/labUi';
import { thinLens } from '../engine/optics';

export function Lens() {
  const [focal, setFocal] = useState(10);
  const [ratio, setRatio] = useState(3);
  const { distance, image, magnification: k } = thinLens(focal, ratio);
  const scale = 143 / Math.max(distance, image);
  const h = 64 / Math.max(1, k);
  const x = 170 - scale * distance;
  const y = 101 - h;
  const x2 = 170 + scale * image,
    y2 = 101 + k * h;
  return (
    <>
      <p>
        Зближуйте предмет і збиральну лінзу. Обидва промені перетинаються в точці перевернутого
        зображення. Масштаб рисунка підлаштовується.
      </p>
      <Plot
        description={
          'Зображення на відстані ' + fmt(image) + ' см від лінзи. Модуль збільшення ' + fmt(k)
        }
      >
        <path d="M12 101H328" stroke={muted} />
        <path
          d="M170 16Q150 101 170 186Q190 101 170 16Z"
          stroke={blue}
          fill={blue}
          fillOpacity=".17"
        />
        <path d={'M' + x + ' 101V' + y + 'l-4 7m8 0l-4 -7'} stroke={gold} strokeWidth="3" />
        <path d={'M' + x2 + ' 101V' + y2 + 'l-4 -7m8 0l-4 7'} stroke={green} strokeWidth="3" />
        <path
          d={'M' + x + ' ' + y + 'H170L' + x2 + ' ' + y2 + 'L' + x + ' ' + y}
          stroke={gold}
          strokeWidth="1.6"
        />
        {[-1, 1].map((side) => (
          <g key={side}>
            <circle cx={170 + side * focal * scale} cy="101" r="3" fill={blue} />
            <text
              x={170 + side * focal * scale}
              y="121"
              fill={blue}
              fontSize="11"
              textAnchor="middle"
            >
              F
            </text>
          </g>
        ))}
      </Plot>
      <Slider
        label="Фокусна відстань"
        min={5}
        max={20}
        value={focal}
        unit=" см"
        onChange={setFocal}
      />
      <Slider
        playback={6}
        label="Відстань у фокусах"
        min={1.25}
        max={4}
        step={0.25}
        value={ratio}
        onChange={setRatio}
      />
      <Readout
        items={[
          ['Предмет', fmt(distance) + ' см', gold],
          ['Зображення', fmt(image, 2) + ' см', green],
          ['|Γ|', fmt(k, 2)],
        ]}
      />
    </>
  );
}
