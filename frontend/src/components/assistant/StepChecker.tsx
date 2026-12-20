import { useState } from 'react';
import type { ExpressionDrill } from '../../data/courses/expressionDrills';
import { FitFormula } from '../FitFormula';
import './assistant.css';
import { CheckCircle2, Info, Lightbulb, MessageCircleQuestion } from 'lucide-react';
import { checkExpressions, type CheckKind, type Sample } from '../../engine/assistant/mathCheck';

const examples = [
  { kind: 'identity', title: 'Подвійний кут', f: 'cos(2x)', g: '1-2*cos(x)^2' },
  { kind: 'derivative', title: 'Добуток', f: 'x*sin(3x)', g: 'sin(3x)+3x*cos(3x)' },
  { kind: 'integral', title: 'Частинами', f: 'x*e^x', g: '(x-1)*e^x+C' },
  { kind: 'integral', title: 'Підстановка', f: '2x*cos(x^2)', g: 'sin(x^2)+C' },
] as const;
const labels = {
  identity: ['Рівність', 'Ліва частина', 'Права частина', 'Ліворуч', 'Праворуч'],
  derivative: ['Похідна', 'Функція f(x)', 'Ваша похідна', 'f′(x)', 'Ваш вираз'],
  integral: ['Первісна', 'Функція f(x)', 'Ваша первісна F(x)', 'f(x)', 'F′(x)'],
};

const number = (value: number) =>
  Number(value.toPrecision(8)).toLocaleString('uk-UA', { maximumSignificantDigits: 8 });

export function StepChecker({
  discuss,
  exercise,
}: {
  discuss: (question: string) => void;
  exercise?: ExpressionDrill;
}) {
  const [kind, setKind] = useState<CheckKind>(exercise?.kind ?? 'identity');
  const [left, setLeft] = useState<string>(exercise?.source ?? examples[0].f);
  const [right, setRight] = useState<string>(exercise ? '' : examples[0].g);
  const [result, setResult] = useState<ReturnType<typeof checkExpressions>>();
  const [error, setError] = useState('');
  const clear = () => {
    setResult(undefined);
    setError('');
  };
  function load(item: (typeof examples)[number]) {
    clear();
    setKind(item.kind);
    setLeft(item.f);
    setRight(item.g);
  }
  const [name, f, g, a, b] = labels[kind];
  const mismatch = result?.mismatch;
  const sampleRows: Sample[] = mismatch ? [mismatch] : (result?.samples.slice(0, 3) ?? []);
  return (
    <section className="tutor-stack">
      {exercise ? (
        <div className="cr-flow">
          <p>{exercise.question}</p>
          <div className="cr-rule">
            <FitFormula displayMode latex={exercise.formula} />
          </div>
        </div>
      ) : (
        <>
          <div>
            <h3 className="ui-heading text-lg">Перевірте свій крок</h3>
            <p className="ui-intro mt-1">
              Обидва вирази обчислюються тут, на пристрої. Змініть приклад або введіть власний.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {examples.map((item) => (
              <button key={item.title} className="ui-choice" onClick={() => load(item)}>
                {item.title}
              </button>
            ))}
          </div>
        </>
      )}
      <form
        className="tutor-stack"
        onSubmit={(event) => {
          event.preventDefault();
          clear();
          try {
            const next = checkExpressions(kind, left, right);
            if (!next.samples.length)
              setError(
                'Не вдалося порівняти вирази в жодній з тестових точок. Перевірте область визначення.',
              );
            else setResult(next);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        {!exercise && (
          <label className="tutor-label">
            Що перевіряємо
            <select
              value={kind}
              className="ui-input"
              onChange={(e) => {
                clear();
                setKind(e.target.value as CheckKind);
              }}
            >
              {Object.entries(labels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label[0]}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className={exercise ? '' : 'tutor-fields'}>
          {!exercise && (
            <label className="tutor-label">
              {f}
              <input
                required
                className="ui-input font-mono"
                spellCheck={false}
                maxLength={160}
                value={left}
                onChange={(e) => {
                  clear();
                  setLeft(e.target.value);
                }}
              />
            </label>
          )}
          <label className="tutor-label">
            {exercise && kind === 'identity' ? 'Ваш вираз' : g}
            <input
              required
              className="ui-input font-mono"
              spellCheck={false}
              maxLength={160}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              value={right}
              onChange={(e) => {
                clear();
                setRight(e.target.value);
              }}
            />
          </label>
        </div>
        <p className="ui-label">
          Вводьте x, π, e, +, −, *, /, ^, sin(x), cos(x), tan(x), ln(x), exp(x), sqrt(x) або abs(x).
          Кути в радіанах.{kind === 'integral' ? ' Довільну сталу +C можна опустити.' : ''}
        </p>
        <button className="ui-btn ui-btn-primary" type="submit">
          Перевірити {kind === 'integral' ? 'похідною' : 'у точках'}
        </button>
      </form>
      {exercise && (
        <div className="space-y-3">
          <details>
            <summary className="cursor-pointer text-sm font-medium">Підказка</summary>
            <p className="mt-2 text-ink-2">{exercise.hint}</p>
          </details>
          <details>
            <summary className="cursor-pointer text-sm font-medium">
              Звірити з прикладом відповіді
            </summary>
            <code className="mt-2 block break-all">{exercise.example}</code>
          </details>
        </div>
      )}
      {error && (
        <p role="alert" className="ui-alert p-3">
          {error}
        </p>
      )}
      {result && (
        <div
          className="tutor-panel tutor-stack"
          aria-live="polite"
          ref={(el) => {
            el?.scrollIntoView({ block: 'nearest' });
          }}
        >
          <h4 className="flex items-center gap-2 font-semibold">
            {mismatch ? (
              <Lightbulb className="text-mark" size={18} />
            ) : (
              <CheckCircle2 className="text-good" size={18} />
            )}
            {mismatch
              ? 'Знайдено розбіжність при x = ' + number(mismatch.x)
              : 'Збіг у тестових точках (' + result.samples.length + ')'}
          </h4>
          <div className="overflow-x-auto">
            <table className="tutor-samples">
              <thead>
                <tr>
                  <th>x</th>
                  <th>{a}</th>
                  <th>{b}</th>
                </tr>
              </thead>
              <tbody>
                {sampleRows.map((row) => (
                  <tr key={row.x}>
                    <td>{number(row.x)}</td>
                    <td>{number(row.left)}</td>
                    <td>{number(row.right)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {exercise && !mismatch && (
            <p className="text-ink-2 text-sm">
              {kind === 'identity'
                ? 'Порівняйте свій запис із завданням. Перевірка оцінює значення виразу, а форму запису звірте самостійно.'
                : kind === 'integral' && !/[+−-]\s*[cс]\s*$/i.test(right)
                  ? 'Щоб отримати всі первісні, допишіть довільну сталу + C.'
                  : null}
            </p>
          )}
          {result.domainDifferences > 0 && (
            <p className="text-mark">
              У частині точок вдалося обчислити лише один вираз. Перевірте обмеження й точки
              розриву.
            </p>
          )}
          <p className="ui-label flex items-start gap-2">
            <Info size={16} className="shrink-0" />
            Числова перевірка допомагає знайти помилку. Збіг значень у вибраних точках не доводить
            тотожність.
          </p>
          <button
            className="ui-link text-mark"
            onClick={() =>
              discuss(
                [
                  exercise?.question ?? name + '.',
                  f + ': ' + left + '.',
                  g + ': ' + right + '.',
                  mismatch
                    ? 'При x = ' +
                      number(mismatch.x) +
                      ' маю ' +
                      a +
                      ' = ' +
                      number(mismatch.left) +
                      ', ' +
                      b +
                      ' = ' +
                      number(mismatch.right) +
                      '. Де помилка?'
                    : 'Перевір розв’язання аналітично й поясни кроки.',
                ].join(' '),
              )
            }
          >
            <MessageCircleQuestion size={16} />
            Розібрати з ШІ
          </button>
        </div>
      )}
    </section>
  );
}
