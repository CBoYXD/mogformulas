import { useState } from 'react';
import { blue, fmt, gold, muted, Readout, Slider } from '../../../components/courses/labUi';
import { rulerReading } from '../engine/mechanics';

export function Ruler() {
  const [n, setN] = useState(10);
  const [mark, setMark] = useState(3);
  const { step, value } = rulerReading(n, mark);
  return (
    <>
      <p>Шкала від 10 до 30. Змініть кількість поділок і знайдіть значення під стрілкою.</p>
      <svg
        role="img"
        aria-label={'Шкала з ' + n + ' поділками, стрілка на ' + fmt(value)}
        className="cr-plot"
        viewBox="0 0 340 108"
        fill="none"
      >
        <path d="M20 70H320" stroke={muted} />
        {Array.from({ length: n + 1 }, (_, i) => (
          <path
            key={i}
            d={'M' + (20 + (300 * i) / n) + ' 70v-' + (i === 0 || i === n ? 30 : 19)}
            stroke={i === mark ? gold : muted}
            strokeWidth="2"
          />
        ))}
        <g fontSize="14" textAnchor="middle" fill={muted}>
          <text x="20" y="94">
            10
          </text>
          <text x="320" y="94">
            30
          </text>
        </g>
        <path
          d="M-7 20L0 36L7 20Z"
          transform={'translate(' + (20 + (300 * mark) / n) + ',0)'}
          fill={gold}
        />
      </svg>
      <Slider
        label="Проміжки"
        min={4}
        max={20}
        value={n}
        onChange={(v) => {
          setMark(Math.min(mark, v));
          setN(v);
        }}
      />
      <Slider label="Номер поділки" min={0} max={n} value={mark} onChange={setMark} />
      <Readout
        items={[
          ['Ціна поділки', fmt(step), blue],
          ['Показ', fmt(value), gold],
        ]}
      />
    </>
  );
}
