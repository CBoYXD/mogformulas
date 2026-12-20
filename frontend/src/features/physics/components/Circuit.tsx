import { useState } from 'react';
import {
  blue,
  Choices,
  fmt,
  gold,
  green,
  Plot,
  Readout,
  Slider,
} from '../../../components/courses/labUi';
import { resistorCircuit, type Connection } from '../engine/electricity';

export function Circuit() {
  const [r, setR] = useState(6);
  const [u, setU] = useState(12);
  const [mode, setMode] = useState<Connection>('single');
  const { equivalent, current, power } = resistorCircuit(u, r, mode);
  const resistor = (x: number, y: number, value: number) => (
    <g transform={'translate(' + x + ',' + y + ')'}>
      <rect
        x="-30"
        y="-13"
        width="60"
        height="26"
        rx="3"
        stroke={gold}
        strokeWidth="2"
        fill="var(--ui-sheet)"
      />
      <text y="5" textAnchor="middle" fill={gold} fontSize="13">
        {value} Ом
      </text>
    </g>
  );
  return (
    <>
      <p>
        Порівняйте струм у колі до та після підключення другого резистора 3 Ом. Джерело ідеальне.
      </p>
      <Choices
        label="З’єднання"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'single', label: 'Один' },
          { value: 'series', label: 'Послідовно' },
          { value: 'parallel', label: 'Паралельно' },
        ]}
      />
      <Plot
        description={
          'Схема кола, загальна напруга ' + u + ' вольтів, сила струму ' + fmt(current) + ' амперів'
        }
      >
        <path d="M84 156V44H294V156H84" stroke={blue} strokeWidth="2" />
        <rect x="74" y="91" width="20" height="19" fill="var(--ui-sheet)" />
        <path d="M63 91H105 M72 109H96" stroke={blue} strokeWidth="3" />
        <text x="8" y="104" fill={blue} fontSize="13">
          {u} В
        </text>
        {mode === 'parallel' && <path d="M122 44V95H258V44" stroke={blue} strokeWidth="2" />}
        {resistor(mode === 'series' ? 145 : 190, 44, r)}
        {mode !== 'single' &&
          resistor(mode === 'series' ? 238 : 190, mode === 'series' ? 44 : 95, 3)}
        <circle cx="190" cy="156" r="23" fill="var(--ui-sheet)" stroke={green} strokeWidth="2" />
        <text x="190" y="162" textAnchor="middle" fontSize="16" fill={green}>
          A
        </text>
      </Plot>
      <Slider label="Напруга" min={1} max={24} value={u} unit=" В" onChange={setU} />
      <Slider label="Опір R₁" min={1} max={12} value={r} unit=" Ом" onChange={setR} />
      <Readout
        items={[
          ['Загальний опір', fmt(equivalent, 2) + ' Ом', gold],
          ['Струм', fmt(current, 2) + ' А', green],
          ['Потужність', fmt(power, 2) + ' Вт', blue],
        ]}
      />
    </>
  );
}
