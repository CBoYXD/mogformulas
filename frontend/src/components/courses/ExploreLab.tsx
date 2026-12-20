import { useState } from 'react';
import { blue, fmt, gold, grid, muted, Plot, Readout, Slider } from './labUi';

interface Experiment {
  guide: string;
  input: [label: string, from: number, to: number, step: number, initial: number, unit?: string];
  output: [label: string, unit: string, calculate: (x: number) => number];
  compare?: [label: string, unit: string, calculate: (x: number) => number];
  discrete?: boolean;
}

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

export const experiments: Record<string, Experiment> = {
  cubes: {
    guide: 'Зафіксуйте b = 2. Порівняйте суму кубів із кубом суми. За якого a вони збігаються?',
    input: ['a', 0, 5, 0.25, 2],
    output: ['a³ + 2³', '', (a) => a ** 3 + 8],
    compare: ['(a + 2)³', '', (a) => (a + 2) ** 3],
  },
  percent: {
    guide:
      'Початкова ціна 100 грн. Порівняйте щорічне зростання на 10% з додаванням 10 грн щороку.',
    input: ['Роки', 0, 12, 1, 4],
    output: ['Складні відсотки', ' грн', (n) => 100 * 1.1 ** n],
    compare: ['Стала надбавка', ' грн', (n) => 100 + 10 * n],
    discrete: true,
  },
  fractions: {
    guide:
      'До третини додайте один дріб із чисельником 1. Простежте за результатом зі зростанням знаменника.',
    input: ['Знаменник n', 1, 12, 1, 4],
    output: ['1/3 + 1/n', '', (n) => 1 / 3 + 1 / n],
    compare: ['1/n', '', (n) => 1 / n],
    discrete: true,
  },
  domain: {
    guide:
      'Дріб (x² − 4)/(x − 2) та пряма x + 2 збігаються всюди, крім однієї точки. Перевірте x = 2.',
    input: ['x', -3, 5, 0.25, 2],
    output: ['Дріб', '', (x) => (x === 2 ? NaN : x + 2)],
    compare: ['x + 2', '', (x) => x + 2],
  },
  input: {
    guide:
      'Порівняйте y = √x та y = |x|. Коли x від’ємний, квадратний корінь у дійсних числах не існує.',
    input: ['x', -4, 4, 0.25, -2],
    output: ['√x', '', Math.sqrt],
    compare: ['|x|', '', Math.abs],
  },
  domains: {
    guide: 'Порівняйте існування √x і дробу 1/√x. У нулі визначений лише перший вираз.',
    input: ['x', -1, 4, 0.25, 0],
    output: ['√x', '', Math.sqrt],
    compare: ['1/√x', '', (x) => (x >= 0.01 ? 1 / Math.sqrt(x) : NaN)],
  },
  composition: {
    guide: 'Візьмемо f(x) = 2x, g(x) = x + 3. Порівняйте дві послідовності застосування функцій.',
    input: ['x', -4, 4, 0.5, 2],
    output: ['f(g(x))', '', (x) => 2 * (x + 3)],
    compare: ['g(f(x))', '', (x) => 2 * x + 3],
  },
  systems: {
    guide:
      'Знайдіть точку, де y = 2x та y = 9 − x мають однакову висоту. Перевірте її в обох рівняннях.',
    input: ['x', 0, 6, 0.25, 2],
    output: ['2x', '', (x) => 2 * x],
    compare: ['9 − x', '', (x) => 9 - x],
  },
  product: {
    guide:
      'Розгляньте f(x) = x sin x. Нахил задають два доданки cos x · x та sin x. Знайдіть точку з нульовим нахилом.',
    input: ['x', -4, 4, 0.1, 1],
    output: ['x sin x', '', (x) => x * Math.sin(x)],
    compare: ['Похідна', '', (x) => Math.sin(x) + x * Math.cos(x)],
  },
  quotient: {
    guide:
      'Для дробу (x − 1)/(x + 1) на додатній півосі похідна додатна. Зі зростанням x нахил зменшується.',
    input: ['x', 0, 6, 0.25, 1],
    output: ['(x − 1)/(x + 1)', '', (x) => (x - 1) / (x + 1)],
    compare: ['Похідна', '', (x) => 2 / (x + 1) ** 2],
  },
  chain: {
    guide:
      'У синуса подвійного кута значення залишаються між −1 та 1, але нахил у нулі подвоюється.',
    input: ['x', -3, 3, 0.1, 0],
    output: ['sin 2x', '', (x) => Math.sin(2 * x)],
    compare: ['2cos 2x', '', (x) => 2 * Math.cos(2 * x)],
  },
  counting: {
    guide:
      'Порівняйте способи обрати пару з n учасників і ті ж пари з призначенням двох різних ролей.',
    input: ['Учасники', 2, 10, 1, 5],
    output: ['З ролями', '', (n) => factorial(n) / factorial(n - 2)],
    compare: ['Без ролей', '', (n) => (n * (n - 1)) / 2],
    discrete: true,
  },
  statistics: {
    guide: 'Вибірка 1, 2, 2, 3, x. Змінюйте найбільше число та простежте за медіаною.',
    input: ['x', 3, 30, 1, 17],
    output: ['Середнє', '', (x) => (8 + x) / 5],
    compare: ['Медіана', '', () => 2],
    discrete: true,
  },
  polygon: {
    guide:
      'Додайте вершину опуклому многокутнику. Порівняйте кількість трикутників з однієї вершини й усіх діагоналей.',
    input: ['Вершини', 3, 12, 1, 6],
    output: ['Трикутники', '', (n) => n - 2],
    compare: ['Діагоналі', '', (n) => (n * (n - 3)) / 2],
    discrete: true,
  },
  sphere: {
    guide: 'Радіус кулі 5. Рухайте площину від центра до поверхні та дослідіть радіус перерізу.',
    input: ['Відстань від центра', 0, 5, 0.1, 3],
    output: ['Радіус перерізу', '', (x) => Math.sqrt(Math.max(0, 25 - x * x))],
  },
  pressure: {
    guide:
      'У воді за ρ = 1000 кг/м³ та g ≈ 10 м/с² порівняйте тиск води й повний тиск за атмосферного тиску 100 кПа.',
    input: ['Глибина', 0, 10, 0.5, 3, ' м'],
    output: ['Тиск води', ' кПа', (h) => 10 * h],
    compare: ['Повний тиск', ' кПа', (h) => 100 + 10 * h],
  },
  momentum: {
    guide:
      'Два однакові візки зчіплюються. Перший має швидкість +3 м/с. Виберіть швидкість другого так, щоб після удару візки зупинилися.',
    input: ['Другий візок', -6, 6, 0.5, -2, ' м/с'],
    output: ['Після зіткнення', ' м/с', (v) => (3 + v) / 2],
  },
  pendulum: {
    guide:
      'Для малих кутів відхилення період нитяного маятника залежить від його довжини. Візьмемо g = 9,81 м/с².',
    input: ['Довжина нитки', 0.1, 3, 0.1, 1, ' м'],
    output: ['Період', ' с', (l) => 2 * Math.PI * Math.sqrt(l / 9.81)],
  },
  matter: {
    guide:
      'У межах пружності напруження прямо пропорційне відносному видовженню. Зразок має довжину 1 м та модуль Юнга 100 ГПа.',
    input: ['Видовження', 0, 1, 0.05, 0.5, ' мм'],
    output: ['Напруження', ' МПа', (x) => 100 * x],
  },
  capacitor: {
    guide: 'Ємність 2 мкФ. Підвищте напругу вдвічі та перевірте, як змінилася енергія поля.',
    input: ['Напруга', 0, 12, 0.5, 5, ' В'],
    output: ['Енергія', ' мкДж', (u) => u * u],
  },
  electrolysis: {
    guide:
      'За сили струму 2 А та електрохімічного еквівалента 0,3 мг/Кл порівняйте масу речовини після однієї та двох хвилин.',
    input: ['Час', 0, 180, 5, 60, ' с'],
    output: ['Маса', ' мг', (t) => 0.6 * t],
  },
  transformer: {
    guide:
      'В ідеальному трансформаторі первинна обмотка має 100 витків і напругу 12 В. Прогнозуйте напругу вторинної.',
    input: ['Вторинні витки', 10, 300, 10, 50],
    output: ['Вторинна напруга', ' В', (n) => (12 * n) / 100],
    discrete: true,
  },
  relativity: {
    guide:
      'З наближенням швидкості до швидкості світла енергія стрімко зростає. Вимірюємо її в одиницях енергії спокою.',
    input: ['Частка v/c', 0, 0.99, 0.01, 0.6],
    output: ['Повна енергія', '', (v) => 1 / Math.sqrt(1 - v * v)],
    compare: ['Кінетична', '', (v) => 1 / Math.sqrt(1 - v * v) - 1],
  },
};

export function ExploreLab({ lessonId }: { lessonId: string }) {
  const { guide, input, output, compare, discrete } = experiments[lessonId];
  const [label, min, max, step, initial, unit] = input;
  const [position, setPosition] = useState(initial);
  const lines = compare ? [output, compare] : [output];
  const count = discrete ? Math.round((max - min) / step) : 160;
  const xs = Array.from({ length: count + 1 }, (_, i) => min + ((max - min) * i) / count);
  const values = lines.flatMap(([, , f]) => xs.map(f)).filter(Number.isFinite);
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const x = (n: number) => 29 + ((n - min) / (max - min)) * 289;
  const y = (n: number) => 169 - ((n - low) / (high - low)) * 145;
  return (
    <>
      <p>{guide}</p>
      <Plot
        description={lines
          .map(([name, units, fn]) => name + ' ' + fmt(fn(position)) + units)
          .join('. ')}
      >
        <path d={'M29 15V169H322 M29 ' + y(0) + 'H322'} stroke={muted} />
        <path
          d={'M' + x(position) + ' 15V169'}
          stroke={grid}
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        {lines.map(([name, , f], i) => {
          const color = i ? blue : gold;
          const v = f(position);
          let start = true;
          const path = xs
            .map((t) => {
              const value = f(t);
              if (!Number.isFinite(value)) {
                start = true;
                return '';
              }
              const op = start ? 'M' : 'L';
              start = false;
              return op + x(t).toFixed(2) + ' ' + y(value).toFixed(2);
            })
            .join('');
          return (
            <g key={name}>
              {discrete ? (
                xs.map((t) => <circle key={t} cx={x(t)} cy={y(f(t))} fill={color} r="2.6" />)
              ) : (
                <path
                  d={path}
                  stroke={color}
                  strokeWidth="2.2"
                  strokeDasharray={lessonId === 'domain' && i ? '4 6' : undefined}
                />
              )}
              {Number.isFinite(v) && (
                <circle
                  cx={x(position)}
                  cy={y(v)}
                  r={i ? 4 : 6}
                  fill={color}
                  stroke="var(--ui-sheet)"
                  strokeWidth="1.5"
                />
              )}
            </g>
          );
        })}
        <g fontSize="11" fill={muted}>
          <text x="28" y="13">
            {fmt(high, 2)}
          </text>
          <text x="28" y="190" textAnchor="middle">
            {fmt(min)}
          </text>
          <text x="318" y="190" textAnchor="middle">
            {fmt(max)}
          </text>
        </g>
      </Plot>
      <Slider
        label={label}
        min={min}
        max={max}
        value={position}
        step={step}
        onChange={setPosition}
        unit={unit}
      />
      <Readout
        items={lines.map(([name, units, f], i) => [
          name,
          fmt(f(position)) + units,
          i ? blue : gold,
        ])}
      />
    </>
  );
}
