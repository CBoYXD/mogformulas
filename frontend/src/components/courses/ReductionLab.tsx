import { useState } from 'react';
import { CirclePlot } from './AngleLab';
import { rad, radianLabel } from './angleGeometry';
import { Graph } from '../graphs/FunctionGraph';
import { Choices, Slider } from './labUi';
import { functions, reduceAngle, type Trig } from './reduction';

const trigChoices = functions.map((value) => ({ value, label: value }));
const bases = [0, 90, 180, 270, 360].map((value) => ({ value, label: value + '°' }));

function TryReduction({ fn, base, offset }: { fn: Trig; base: number; offset: number }) {
  const [sign, pickSign] = useState('');
  const [name, pickName] = useState('');
  const r = reduceAngle(fn, base, offset);
  const correctSign = r.positive ? '+' : '−';
  const expression = fn + '(' + base + '° ' + (offset > 0 ? '+' : '−') + ' α)';
  const solved = sign === correctSign && name === r.name;
  return (
    <>
      <p>
        <strong>
          1. Який знак у {fn} {r.degrees}°?
        </strong>{' '}
        Це {r.quadrant} чверть{r.degrees !== r.angle ? ' (' + r.angle + '°)' : ''}.
      </p>
      <Choices
        label="Знак відповіді"
        options={['+', '−'].map((value) => ({ value, label: value }))}
        value={sign}
        onChange={pickSign}
      />
      <div aria-live="polite">
        {sign && (
          <p>
            {sign === correctSign ? 'Так' : 'Перевірте знак'} — {r.reason}.
          </p>
        )}
      </div>
      <p>
        <strong>2. Що залишиться перед α?</strong> Відлік від {base}° ({radianLabel(base)} рад).
      </p>
      <Choices
        label="Функція після зведення"
        value={name}
        options={trigChoices}
        onChange={pickName}
      />
      <div aria-live="polite">
        {name && (
          <p>
            {name === r.name ? 'Правильно. ' : 'Спробуйте ще раз. '}
            {r.swap
              ? 'Від вертикальної осі міняємо sin ↔ cos і tg ↔ ctg.'
              : 'Від горизонтальної осі назва зберігається.'}
          </p>
        )}
        {solved && (
          <div className="cr-reduced">
            {expression} = {r.positive ? '' : '−'}
            {r.name} α
          </div>
        )}
      </div>
    </>
  );
}

export function ReductionLab() {
  const [fn, setFn] = useState<Trig>('cos');
  const [base, setBase] = useState(90);
  const [direction, setDirection] = useState(1);
  const [alpha, setAlpha] = useState(30);
  const offset = direction * alpha;
  const degrees = base + offset;
  const onGraph = degrees > 360 ? degrees - 360 : degrees;
  return (
    <div className="cr-reduction">
      <Choices label="Початкова функція" options={trigChoices} value={fn} onChange={setFn} />
      <Choices label="Від якої осі рахуємо" options={bases} value={base} onChange={setBase} />
      <Choices
        label="Напрям повороту"
        options={[
          { value: 1, label: '+ α' },
          { value: -1, label: '− α' },
        ]}
        value={direction}
        onChange={setDirection}
      />
      <div className="cr-reduced">
        {fn}({base}° {direction === 1 ? '+' : '−'} {alpha}°) = {fn}({base + offset}°)
      </div>
      <CirclePlot angle={base + offset} from={base} />
      <Slider
        label="Гострий кут α"
        min={5}
        max={85}
        step={5}
        unit="°"
        value={alpha}
        onChange={setAlpha}
      />
      <TryReduction key={[fn, base, offset].join('/')} fn={fn} base={base} offset={offset} />
      <div className="fn-body cr-angle-graph">
        <strong>y = {fn} x</strong>
        <Graph id={fn === 'tg' ? 'tan' : fn === 'ctg' ? 'cot' : fn} fixed={rad(onGraph)} />
        <p>
          {degrees > 360 ? 'Відняли повний оберт 360°. ' : ''}
          На графіку по горизонталі відкладаємо кут. Точка над віссю x означає плюс, під віссю —
          мінус.
        </p>
      </div>
    </div>
  );
}
