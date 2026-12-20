import { useState } from 'react';
import { ArrowRight, ArrowDown, ArrowUp, ChevronDown, GitFork, CheckCircle2 } from 'lucide-react';
import { FitFormula } from '../FitFormula';
import './trig-tree.css';

interface Identity {
  id: string;
  name: string;
  from: string[];
  why: string;
  math: string;
  recall: string;
  answer: string;
  choices: string[];
}
const L = String.raw;

// Dependencies are teaching routes. Each edge is explained by the target's transformation.
export const identities: Identity[] = [
  {
    id: 'circle',
    name: 'Одиничне коло',
    from: [],
    math: L`P=(\cos x,\sin x)`,
    why: 'На колі радіуса 1 кожній точці відповідає кут x. Горизонтальна координата — косинус, вертикальна — синус.',
    recall: 'Яка координата залишається незмінною при заміні x на −x?',
    answer: 'Горизонтальна',
    choices: ['Вертикальна', 'Горизонтальна', 'Обидві'],
  },
  {
    id: 'identity',
    name: 'Тотожність',
    from: ['circle'],
    math: L`\cos^2 x+\sin^2 x=1`,
    why: 'Підставте координати точки у рівняння кола. Сума квадратів координат дорівнює квадрату радіуса.',
    recall: 'Чим можна замінити sin² x?',
    answer: '1 − cos² x',
    choices: ['cos² x − 1', '1 − cos² x', '1 + cos² x'],
  },
  {
    id: 'sum',
    name: 'Сума кутів',
    from: ['circle'],
    math: L`\cos(x+y)=\cos x\cos y-\sin x\sin y`,
    why: 'Візьміть одиничні вектори під кутами x і −y. Їхній скалярний добуток дорівнює косинусу різниці цих кутів. Синус від −y змінює знак.',
    recall: 'Як зміниться знак між добутками в cos(x − y)?',
    answer: 'Буде плюс',
    choices: ['Буде мінус', 'Буде плюс'],
  },
  {
    id: 'double-cos',
    name: 'Косинус 2x',
    from: ['sum', 'identity'],
    math: L`\cos 2x=\cos^2 x-\sin^2 x=2\cos^2 x-1`,
    why: 'Покладіть y = x у косинусі суми. Далі замініть sin² x на 1 − cos² x і розкрийте дужки. Щоб залишити синус, замініть натомість cos² x.',
    recall: 'Яка форма потрібна, якщо відомо лише sin x?',
    answer: '1 − 2sin² x',
    choices: ['2sin² x − 1', '1 − 2sin² x', '1 + 2sin² x'],
  },
  {
    id: 'double-sin',
    name: 'Синус 2x',
    from: ['sum'],
    math: L`\sin 2x=\sin x\cos x+\cos x\sin x=2\sin x\cos x`,
    why: 'У формулі синуса суми підставте два однакові кути. Добутки однакові, залишається додати їх.',
    recall: 'Чому перед добутком стоїть 2?',
    answer: 'Два однакові доданки',
    choices: ['Квадрат добутку', 'Два однакові доданки', 'Подвоєний радіус'],
  },
  {
    id: 'reduce',
    name: 'Пониження степеня',
    from: ['double-cos'],
    math: L`\sin^2 x=\frac{1-\cos 2x}{2},\quad \cos^2 x=\frac{1+\cos 2x}{2}`,
    why: 'Виразіть квадрат із кожної форми косинуса подвійного кута. Перенесіть одиницю, потім поділіть обидві частини на коефіцієнт при квадраті.',
    recall: 'Яка перевірка при x = 0 правильна?',
    answer: 'sin² 0 = (1 − 1)/2',
    choices: ['sin² 0 = (1 + 1)/2', 'sin² 0 = (1 − 1)/2'],
  },
  {
    id: 'half',
    name: 'Половинний кут',
    from: ['reduce', 'circle'],
    math: L`\left|\cos\frac{x}{2}\right|=\sqrt{\frac{1+\cos x}{2}}`,
    why: 'Замініть x на x/2 у формулі пониження степеня. Квадратний корінь із квадрата дає модуль. Щоб обрати знак, знайдіть чверть саме для x/2.',
    recall: 'Якщо x = 240°, який знак має cos(x/2)?',
    answer: 'Мінус',
    choices: ['Плюс', 'Мінус', 'Значення нульове'],
  },
  {
    id: 'tan-half',
    name: 'Тангенс x/2',
    from: ['double-sin', 'reduce'],
    math: L`\tan\frac{x}{2}=\frac{\sin x}{1+\cos x},\quad \cos x\ne-1`,
    why: 'У чисельнику розкрийте синус подвійного кута, у знаменнику замініть 1 + cos x на 2cos²(x/2). Скоротіть спільний множник 2cos(x/2).',
    recall: 'Для якого кута x цей дріб не визначений?',
    answer: '180°',
    choices: ['0°', '180°', '90°'],
  },
  {
    id: 'triple',
    name: 'Потрійний кут',
    from: ['sum', 'double-cos', 'double-sin'],
    math: L`\cos 3x=\cos 2x\cos x-\sin 2x\sin x=4\cos^3 x-3\cos x`,
    why: 'Запишіть 3x як 2x + x. Розкрийте косинус суми та підставте формули подвійного кута. Усуньте квадрат синуса за основною тотожністю.',
    recall: 'Що отримаємо при x = 0?',
    answer: '4 − 3 = 1',
    choices: ['3 − 4 = −1', '4 − 3 = 1', '0'],
  },
  {
    id: 'sum-product',
    name: 'Сума в добуток',
    from: ['sum'],
    math: L`\sin a+\sin b=2\sin\frac{a+b}2\cos\frac{a-b}2`,
    why: 'Додайте sin(x + y) і sin(x − y). Два різнойменні доданки скоротяться. Покладіть x = (a + b)/2 та y = (a − b)/2.',
    recall: 'Якщо a = b, що вийде?',
    answer: '2sin a',
    choices: ['0', '2sin a', 'sin 2a'],
  },
  {
    id: 'product-sum',
    name: 'Добуток у суму',
    from: ['sum'],
    math: L`\cos x\cos y=\frac{\cos(x+y)+\cos(x-y)}2`,
    why: 'Додайте косинуси суми та різниці кутів. Добутки синусів скоротяться, добуток косинусів повториться двічі.',
    recall: 'На що потрібно поділити суму косинусів?',
    answer: 'На 2',
    choices: ['На 2', 'На 4', 'На cos y'],
  },
];
const node = (id: string) => identities.find((n) => n.id === id)!;
const base = ['circle', 'identity'];
interface Props {
  lessonId: string;
  onLesson: (topicId: string, lessonId: string) => void;
}
export function TrigTree({ lessonId, onLesson }: Props) {
  const [id, setId] = useState(node(lessonId)?.id ?? 'double-cos');
  const current = node(id);
  const next = identities.filter((n) => n.from.includes(id)).map((n) => n.id);
  const [response, answer] = useState('');
  const [reveal, setReveal] = useState(true);
  const pick = (target: string) => {
    setId(target);
    answer('');
    setReveal(true);
  };
  const row = (keys: string[]) => (
    <div className="identity-row">
      {keys.map((key) => (
        <button key={key} type="button" onClick={() => pick(key)}>
          {node(key).name}
        </button>
      ))}
    </div>
  );
  return (
    <details className="identity-tree">
      <summary>
        <GitFork size={18} />
        <span>Звідки беруться тотожності</span>
        <ChevronDown size={16} />
      </summary>
      <div className="identity-grid">
        <div className="identity-links">
          <label>
            Оберіть формулу
            <select value={id} className="ui-input" onChange={(e) => pick(e.target.value)}>
              {identities.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </label>
          {current.from.length > 0 && (
            <>
              <small>З чого виводимо</small>
              {row(current.from)}
              <ArrowDown size={16} />
            </>
          )}
          <strong>{current.name}</strong>
          {next.length > 0 && (
            <>
              <ArrowDown size={16} />
              <small>Що можна вивести</small>
              {row(next)}
            </>
          )}
          {!next.length && (
            <button className="ui-link" onClick={() => pick('circle')} type="button">
              <ArrowUp size={16} />
              До початку
            </button>
          )}
        </div>
        <div className="identity-practice" key={id}>
          <button
            type="button"
            className="identity-formula"
            onClick={() => setReveal(!reveal)}
            aria-expanded={reveal}
          >
            {reveal ? (
              <FitFormula latex={current.math} displayMode />
            ) : (
              'Пригадайте запис, потім відкрийте'
            )}
            <small>{reveal ? 'Сховати й пригадати' : 'Показати формулу'}</small>
          </button>
          <p>{current.why}</p>
          <strong>{current.recall}</strong>
          <div className="identity-row">
            {current.choices.map((choice) => (
              <button
                type="button"
                key={choice}
                data-right={response === choice ? choice === current.answer : undefined}
                onClick={() => answer(choice)}
              >
                {choice}
              </button>
            ))}
          </div>
          {response && (
            <p role="status" className={response === current.answer ? 'text-good' : 'text-bad'}>
              {response === current.answer ? (
                <>
                  <CheckCircle2 size={15} /> Правильно
                </>
              ) : (
                'Спробуйте ще раз. Перевірте перехід за формулою вище.'
              )}
            </p>
          )}
          <button
            type="button"
            className="ui-link text-mark"
            onClick={() => onLesson(base.includes(id) ? 'alg-trig-base' : 'alg-trig-adv', id)}
          >
            До пояснення <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </details>
  );
}
