import { useState } from 'react';
import {
  blue,
  Choices,
  fmt,
  gold,
  muted,
  Plot,
  Readout,
  Slider,
} from '../../../components/courses/labUi';
import { inverseSquare } from '../engine/electricity';

export function InverseSquare({ gravity }: { gravity: boolean }) {
  const [distance, setDistance] = useState(2);
  const [same, setSame] = useState(1);
  const width = 44 * distance;
  const right = 170 + width / 2;
  const left = 170 - width / 2;
  const { opposed, ratio } = inverseSquare(distance, gravity, Boolean(same));
  const d = (opposed ? 1 : -1) * 58 * ratio;
  const sign = Math.sign(d);
  return (
    <>
      <p>
        Порівняйте модуль сили з початковим за відстані 1. При збільшенні відстані у два рази сила
        зменшується вчетверо.
      </p>
      {!gravity && (
        <Choices
          label="Знаки зарядів"
          value={same}
          onChange={setSame}
          options={[
            { value: 1, label: 'Однойменні' },
            { value: 0, label: 'Різнойменні' },
          ]}
        />
      )}
      <Plot description={opposed ? 'Взаємне притягання' : 'Взаємне відштовхування'}>
        <path
          d={'M' + left + ' 139H' + right + ' M' + left + ' 132v14 M' + right + ' 132v14'}
          stroke={muted}
        />
        <circle cx={left} cy="97" r="17" fill={gold} fillOpacity=".2" stroke={gold} />
        <circle cx={right} cy="97" r="17" fill={blue} fillOpacity=".2" stroke={blue} />
        <path
          d={'M' + left + ' 62h' + d + 'l' + -sign * 5 + ' 4m0 -8l' + sign * 5 + ' 4'}
          stroke={gold}
          strokeWidth="2.5"
        />
        <path
          d={'M' + right + ' 39h' + -d + 'l' + sign * 5 + ' 4m0 -8l' + -sign * 5 + ' 4'}
          stroke={blue}
          strokeWidth="2.5"
        />
        <g textAnchor="middle" fontSize="15">
          <text x={left} y="103" fill={gold}>
            {gravity ? 'm' : '+'}
          </text>
          <text x={right} y="103" fill={blue}>
            {gravity ? 'M' : same ? '+' : '−'}
          </text>
          <text x="170" y="167" fill={muted}>
            r = {fmt(distance)}
          </text>
        </g>
      </Plot>
      <Slider
        min={1}
        max={5}
        step={0.5}
        value={distance}
        label="Відстань r"
        onChange={setDistance}
      />
      <Readout
        items={[
          [opposed ? 'Притягання' : 'Відштовхування', fmt(100 * ratio, 2) + '%', gold],
          ['Відношення сил', fmt(ratio), blue],
        ]}
      />
    </>
  );
}
