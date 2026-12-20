import { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import { Choices } from './labUi';

const byParts = [
  {
    u: 'x',
    dv: 'e^x\\,dx',
    du: 'dx',
    v: 'e^x',
    before: '\\int xe^x\\,dx',
    after: 'xe^x-\\int e^x\\,dx',
  },
  {
    u: 'x',
    dv: '\\sin x\\,dx',
    du: 'dx',
    v: '-\\cos x',
    before: '\\int x\\sin x\\,dx',
    after: '-x\\cos x+\\int\\cos x\\,dx',
  },
  {
    u: 'x^2',
    dv: '\\cos x\\,dx',
    du: '2x\\,dx',
    v: '\\sin x',
    before: '\\int x^2\\cos x\\,dx',
    after: 'x^2\\sin x-2\\int x\\sin x\\,dx',
  },
  {
    u: '\\ln x',
    dv: 'dx',
    du: '\\frac{dx}x',
    v: 'x',
    before: '\\int\\ln x\\,dx,\\quad x>0',
    after: 'x\\ln x-\\int dx',
  },
];

export function PartsLab() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [u, setU] = useState('');
  const [dv, setDv] = useState('');
  const current = byParts[index];
  const tokens = index % 2 === 0 ? [current.dv, current.u] : [current.u, current.dv];
  const full = Boolean(u && dv);
  const optimal = u === current.u && dv === current.dv;

  const choose = (slot: 'u' | 'dv', value: string) => {
    if (!tokens.includes(value)) return;
    if (slot === 'u') {
      setU(value);
      if (dv === value) setDv(u);
    } else {
      setDv(value);
      if (u === value) setU(dv);
    }
    setSelected(undefined);
  };

  const slot = (name: 'u' | 'dv', value: string) => (
    <button
      type="button"
      className="cr-slot"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        choose(name, e.dataTransfer.getData('text/plain'));
      }}
      onClick={() => {
        if (selected) choose(name, selected);
        else if (value) setSelected(value);
      }}
      aria-label={'Призначити ' + name + (value ? ' · ' + value : '')}
    >
      <span>{name} = </span>
      {value ? <FitFormula latex={value} /> : <span>…</span>}
    </button>
  );

  function reset(next: number) {
    setIndex(next);
    setSelected(undefined);
    setU('');
    setDv('');
  }

  return (
    <>
      <p>Перетягніть частини до u та dv або натисніть спочатку на вираз, потім на його місце.</p>
      <FitFormula displayMode latex={current.before} />
      <div className="cr-twin">
        {tokens.map((value) => (
          <button
            type="button"
            draggable
            key={value}
            className="cr-token"
            aria-pressed={selected === value}
            onClick={() => setSelected(value)}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', value);
              setSelected(value);
            }}
          >
            <FitFormula latex={value} />
          </button>
        ))}
      </div>
      <div className="cr-twin">
        {slot('u', u)}
        {slot('dv', dv)}
      </div>
      {full && (
        <div role="status" className="cr-flow">
          {optimal ? (
            <>
              <strong className="text-good flex items-center gap-1">
                <Check size={16} />
                Вдалий вибір
              </strong>
              <FitFormula latex={'du=' + current.du + ',\\quad v=' + current.v} displayMode />
              <p>Після підстановки у формулу отримаємо</p>
              <FitFormula latex={current.after} displayMode />
            </>
          ) : (
            <p>
              Поміняйте частини місцями. Диференціал dx входить до dv. Множник u має спроститися
              після диференціювання.
            </p>
          )}
        </div>
      )}
      <div className="cr-actions">
        <button type="button" className="ui-link" onClick={() => reset(index)}>
          <RefreshCw size={16} />
          Скинути
        </button>
        <button
          type="button"
          className="ui-link"
          onClick={() => reset((index + 1) % byParts.length)}
        >
          Інший приклад
        </button>
      </div>
    </>
  );
}

const inner = [
  {
    before: '\\int 2x\\sin(x^2)\\,dx',
    inner: 'x^2',
    du: '2x\\,dx',
    options: ['2x', '\\sin x'],
    after: '\\int\\sin u\\,du=-\\cos u+C',
    result: '-\\cos(x^2)+C',
  },
  {
    before: '\\int\\frac{3x^2}{1+x^3}\\,dx',
    inner: '1+x^3',
    du: '3x^2\\,dx',
    options: ['3x^2', '1+x^2'],
    after: '\\int\\frac{du}u=\\ln|u|+C',
    result: '\\ln|1+x^3|+C',
  },
  {
    before: '\\int e^{\\sin x}\\cos x\\,dx',
    inner: '\\sin x',
    du: '\\cos x\\,dx',
    options: ['\\cos x', 'e^x'],
    after: '\\int e^u\\,du=e^u+C',
    result: 'e^{\\sin x}+C',
  },
];
export function SubstitutionLab() {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState('');
  const sample = inner[index];
  const options = [...sample.options];
  options.splice((index + 1) % 3, 0, sample.inner);
  return (
    <>
      <p>Виберіть вираз для u, щоб одразу перейти до табличної первісної.</p>
      <FitFormula displayMode latex={sample.before} />
      <div className="cr-twin cr-three">
        {options.map((value) => (
          <button
            key={value}
            type="button"
            className="cr-token"
            aria-pressed={value === choice}
            onClick={() => setChoice(value)}
          >
            <FitFormula latex={value} />
          </button>
        ))}
      </div>
      {choice && (
        <div className="cr-flow" role="status">
          {choice === sample.inner ? (
            <>
              <FitFormula displayMode latex={'du=' + sample.du} />
              <FitFormula displayMode latex={sample.after} />
              <p>Після повернення до змінної x</p>
              <FitFormula displayMode latex={sample.result} />
            </>
          ) : (
            <p>Знайдіть внутрішній вираз, похідна якого вже є серед множників під інтегралом.</p>
          )}
        </div>
      )}
      <button
        type="button"
        className="ui-btn ui-btn-secondary"
        onClick={() => {
          setIndex((index + 1) % inner.length);
          setChoice('');
        }}
      >
        Інший приклад
      </button>
    </>
  );
}

const rewrites: Record<string, [string, string, string, string][]> = {
  'power-integral': [
    [
      'x^3',
      '\\frac{x^4}4+C',
      'x^4+C',
      'Степінь зріс до чотирьох. Новий показник стає знаменником.',
    ],
    ['x^{-1}', '\\ln|x|+C', 'x^0+C', 'Степеневе правило тут поділило б на нуль.'],
    [
      '\\sqrt x',
      '\\frac23x^{3/2}+C',
      '\\frac32 x^{3/2}+C',
      'Новий показник 3/2. Ділення на 3/2 дає множник 2/3.',
    ],
  ],
  'table-int': [
    ['\\cos x', '\\sin x+C', '-\\sin x+C', 'Похідна синуса — косинус.'],
    ['\\sin x', '-\\cos x+C', '\\cos x+C', 'Знак мінус компенсує мінус із похідної косинуса.'],
    ['3^x', '\\frac{3^x}{\\ln3}+C', '3^x\\ln3+C', 'Похідна 3ˣ містить множник ln 3.'],
  ],
  'linear-int': [
    ['x+e^x', '\\frac{x^2}2+e^x+C', 'x^2+e^x+C', 'Первісна від x дає x²/2.'],
    ['2x-\\cos x', 'x^2-\\sin x+C', 'x^2+\\sin x+C', 'Мінус між доданками залишається.'],
    ['4x^3+5', 'x^4+5x+C', 'x^4+5+C', 'Первісна сталої 5 дорівнює 5x з точністю до сталої.'],
  ],
  'linear-arg': [
    ['\\cos(3x)', '\\frac13\\sin(3x)+C', '3\\sin(3x)+C', 'Коефіцієнт 3 компенсуємо діленням.'],
    ['e^{2-x}', '-e^{2-x}+C', 'e^{2-x}+C', 'У показника 2 − x похідна −1.'],
    [
      '(2x+1)^2',
      '\\frac{(2x+1)^3}{6}+C',
      '\\frac{(2x+1)^3}3+C',
      'Ділимо на новий степінь 3 і додатково на 2.',
    ],
  ],
  'trig-integral': [
    [
      '\\sin^2x',
      '\\frac x2-\\frac{\\sin2x}4+C',
      '\\frac x2+\\frac{\\sin2x}4+C',
      'Для квадрата синуса у формулі пониження степеня мінус.',
    ],
    [
      '\\cos^2x',
      '\\frac x2+\\frac{\\sin2x}4+C',
      '\\frac x2+\\frac{\\sin2x}2+C',
      'Виникають дві половини. Одна від пониження степеня, друга від подвійного кута.',
    ],
    [
      '\\sin x\\cos x',
      '\\frac{\\sin^2x}2+C',
      '\\sin^2x+C',
      'Візьміть u = sin x, тоді du = cos x dx.',
    ],
  ],
  rational: [
    [
      '\\frac1{x(x+1)}',
      '\\ln|x|-\\ln|x+1|+C',
      '\\ln|x|+\\ln|x+1|+C',
      'Дріб розкладається як 1/x − 1/(x + 1).',
    ],
    [
      '\\frac2{x(x+2)}',
      '\\ln|x|-\\ln|x+2|+C',
      '\\ln|x+2|-\\ln|x|+C',
      'Дріб розкладається як 1/x − 1/(x + 2).',
    ],
    [
      '\\frac2{x^2-1}',
      '\\ln|x-1|-\\ln|x+1|+C',
      '\\ln|x+1|-\\ln|x-1|+C',
      'Різниця 1/(x − 1) − 1/(x + 1) має чисельник 2.',
    ],
  ],
};

export function VerificationLab({ lessonId }: { lessonId: string }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState('');
  const pool = rewrites[lessonId];
  const [initial, good, bad, reason] = pool[i];
  return (
    <>
      <p>Відновіть первісну. Перевірте кожний варіант похідною на проміжку визначення.</p>
      <FitFormula displayMode latex={'\\int ' + initial + '\\,dx'} />
      {(i % 2 ? [bad, good] : [good, bad]).map((value) => (
        <button
          type="button"
          key={value}
          className="cr-token"
          aria-pressed={value === picked}
          onClick={() => setPicked(value)}
        >
          <FitFormula displayMode latex={value} />
        </button>
      ))}
      {picked && (
        <p role="status">
          <strong>{picked === good ? 'Правильно. ' : 'Спробуйте ще раз. '}</strong>
          {reason}
        </p>
      )}
      <Choices
        label="Приклад для відновлення"
        value={i}
        onChange={(v) => {
          setI(v);
          setPicked('');
        }}
        options={pool.map((_, v) => ({ value: v, label: 'Приклад ' + (v + 1) }))}
      />
    </>
  );
}
