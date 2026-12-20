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
import { leverMoments } from '../engine/mechanics';

export function Lever() {
  const [left, setLeft] = useState(2);
  const [right, setRight] = useState(4);
  const [force, setForce] = useState(2);
  const { leftMoment, rightMoment, delta } = leverMoments(left, right, force);
  const x = 170 - 26 * left,
    y = 170 + 26 * right;
  return (
    <>
      <p>Обидві сили напрямлені вниз. Доберіть плече чи силу справа, щоб моменти зрівноважилися.</p>
      <Plot
        description={'Лівий момент ' + 6 * left + ', правий ' + force * right + ' ньютон-метрів'}
      >
        <path d="M20 100H320" stroke={muted} strokeWidth="5" strokeLinecap="round" />
        <path d="M170 103l-14 26h28Z" fill={muted} />
        <path d={'M' + x + ' 38V96l-5 -6m10 0l-5 6'} stroke={gold} strokeWidth="2.5" />
        <path
          d={'M' + y + ' ' + (96 - force * 9.5) + 'V96l-5 -6m10 0l-5 6'}
          stroke={blue}
          strokeWidth="2.5"
        />
        <g textAnchor="middle" fontSize="13">
          <text x={x} y="27" fill={gold}>
            6 Н
          </text>
          <text x={y} y={87 - force * 9.5} fill={blue}>
            {force} Н
          </text>
          <text x={(x + 170) / 2} y="150" fill={gold}>
            {left} м
          </text>
          <text x={(y + 170) / 2} y="150" fill={blue}>
            {right} м
          </text>
          <text x="170" y="184" fill={delta ? muted : green}>
            {delta === 0
              ? 'Рівновага'
              : delta > 0
                ? 'Переважає лівий момент'
                : 'Переважає правий момент'}
          </text>
        </g>
      </Plot>
      <div className="cr-twin">
        <Slider label="Ліве плече" min={1} max={5} unit=" м" value={left} onChange={setLeft} />
        <Slider label="Праве плече" min={1} max={5} unit=" м" value={right} onChange={setRight} />
      </div>
      <Slider label="Сила справа" min={1} max={8} unit=" Н" value={force} onChange={setForce} />
      <Readout
        items={[
          ['Зліва', fmt(leftMoment) + ' Н·м', gold],
          ['Справа', fmt(rightMoment) + ' Н·м', blue],
        ]}
      />
    </>
  );
}
