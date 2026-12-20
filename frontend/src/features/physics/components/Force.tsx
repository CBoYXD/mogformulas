import { useState } from 'react';
import {
  blue,
  fmt,
  gold,
  green,
  grid,
  muted,
  Plot,
  Readout,
  Slider,
} from '../../../components/courses/labUi';
import { oppositeForces } from '../engine/mechanics';

export function Force() {
  const [left, setLeft] = useState(4);
  const [right, setRight] = useState(8);
  const [mass, setMass] = useState(2);
  const { total, acceleration } = oppositeForces(left, right, mass);
  const arrow = (x: number, y: number, w: number, color: string) => (
    <path
      d={
        'M' +
        x +
        ' ' +
        y +
        'h' +
        w +
        'l' +
        -Math.sign(w) * 6 +
        ' -5m0 10l' +
        Math.sign(w) * 6 +
        ' -5'
      }
      stroke={color}
      strokeWidth="2.8"
    />
  );
  return (
    <>
      <p>
        Уздовж горизонталі діють дві сили. Додатний напрямок праворуч. Зрівняйте сили й перевірте
        прискорення.
      </p>
      <Plot description={'Сили ' + left + ' Н ліворуч і ' + right + ' Н праворуч'}>
        <rect
          x="134"
          y="69"
          width="72"
          height="61"
          rx="6"
          stroke={muted}
          fill={muted}
          fillOpacity=".12"
        />
        <path d="M10 132H330" stroke={grid} strokeWidth="3" />
        {arrow(133, 100, -left * 9, blue)}
        {arrow(207, 100, right * 9, gold)}
        {total !== 0 && arrow(170, 165, total * 9, green)}
        <g textAnchor="middle" fontSize="14">
          <text x="170" y="104" fill="currentColor">
            {mass} кг
          </text>
          <text x="78" y="84" fill={blue}>
            {left} Н
          </text>
          <text x="262" y="84" fill={gold}>
            {right} Н
          </text>
          <text x="170" y="191" fill={green}>
            {fmt(total)} Н
          </text>
        </g>
      </Plot>
      <Slider label="Сила ліворуч" min={1} max={12} value={left} unit=" Н" onChange={setLeft} />
      <Slider label="Сила праворуч" min={1} max={12} value={right} unit=" Н" onChange={setRight} />
      <Slider label="Маса" min={1} max={6} value={mass} unit=" кг" onChange={setMass} />
      <Readout
        items={[
          ['Рівнодійна', fmt(total) + ' Н', green],
          ['Прискорення', fmt(acceleration) + ' м/с²', gold],
        ]}
      />
    </>
  );
}
