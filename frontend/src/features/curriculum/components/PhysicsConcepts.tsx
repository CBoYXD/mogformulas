import type { topicConcepts } from '../engine/catalog';

function LensSignDiagram() {
  return (
    <figure className="my-3">
      <svg
        viewBox="0 0 300 120"
        role="img"
        aria-label="Предмет і два альтернативні положення зображення відносно тонкої лінзи"
        className="h-auto w-full"
      >
        <line x1="10" y1="65" x2="290" y2="65" stroke="currentColor" />
        <line x1="150" y1="15" x2="150" y2="110" stroke="currentColor" strokeWidth="2" />
        <line x1="45" y1="65" x2="45" y2="30" stroke="currentColor" strokeWidth="2" />
        <path d="M40 37 L45 30 L50 37" fill="none" stroke="currentColor" strokeWidth="2" />
        <line
          x1="100"
          y1="65"
          x2="100"
          y2="37"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <path d="M95 44 L100 37 L105 44" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="245" y1="65" x2="245" y2="100" stroke="currentColor" strokeWidth="2" />
        <path d="M240 93 L245 100 L250 93" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="40" y="20" fontSize="14" fill="currentColor">
          1
        </text>
        <text x="95" y="27" fontSize="14" fill="currentColor">
          2
        </text>
        <text x="155" y="23" fontSize="14" fill="currentColor">
          3
        </text>
        <text x="240" y="55" fontSize="14" fill="currentColor">
          4
        </text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">
        1 — предмет (d &gt; 0); 2 — уявне зображення (f &lt; 0); 3 — лінза; 4 — дійсне зображення (f
        &gt; 0). Зображення 2 і 4 — альтернативні випадки.
      </figcaption>
    </figure>
  );
}

export function MotionGraphExample() {
  return (
    <figure className="my-3">
      <svg
        viewBox="0 0 300 180"
        role="img"
        aria-label="Графік швидкості: від 2 до 6 метрів за секунду за 2 секунди"
        className="h-auto w-full"
      >
        <path d="M45 150 H270 M45 150 V25" fill="none" stroke="currentColor" />
        <path
          d="M45 150 L45 115 L250 45 L250 150 Z"
          fill="color-mix(in srgb, var(--ui-good) 16%, transparent)"
        />
        <path d="M45 115 L250 45" fill="none" stroke="var(--ui-good)" strokeWidth="3" />
        <path
          d="M45 115 H250 M45 45 H250 M250 45 V150"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeDasharray="4 4"
        />
        <circle cx="45" cy="115" r="3" fill="var(--ui-good)" />
        <circle cx="250" cy="45" r="3" fill="var(--ui-good)" />
        <text x="14" y="119" fontSize="12" fill="currentColor">
          2
        </text>
        <text x="14" y="49" fontSize="12" fill="currentColor">
          6
        </text>
        <text x="42" y="166" fontSize="12" fill="currentColor">
          0
        </text>
        <text x="246" y="166" fontSize="12" fill="currentColor">
          2
        </text>
        <text x="45" y="16" fontSize="12" fill="currentColor">
          v, м/с
        </text>
        <text x="255" y="176" fontSize="12" fill="currentColor">
          t, с
        </text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">
        Площа зафарбованої трапеції — переміщення; нахил прямої — прискорення.
      </figcaption>
    </figure>
  );
}

export function GasGraphExample() {
  const points = Array.from({ length: 17 }, (_, i) => {
    const x = 112.5 + i * 9;
    return `${x},${150 - 5400 / (x - 45)}`;
  }).join(' ');
  return (
    <figure className="my-3">
      <svg
        viewBox="0 0 300 180"
        role="img"
        aria-label="Ізотерма ідеального газу: 200 кілопаскалів при 0,5 літра і 100 кілопаскалів при 1 літрі"
        className="h-auto w-full"
      >
        <path d="M45 150 H270 M45 150 V25" fill="none" stroke="currentColor" />
        <polyline points={points} fill="none" stroke="var(--ui-good)" strokeWidth="3" />
        <path
          d="M45 70 H112.5 V150 M45 110 H180 V150"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeDasharray="4 4"
        />
        <circle cx="112.5" cy="70" r="3" fill="var(--ui-good)" />
        <circle cx="180" cy="110" r="3" fill="var(--ui-good)" />
        <text x="9" y="74" fontSize="12" fill="currentColor">
          200
        </text>
        <text x="9" y="114" fontSize="12" fill="currentColor">
          100
        </text>
        <text x="102" y="166" fontSize="12" fill="currentColor">
          0,5
        </text>
        <text x="177" y="166" fontSize="12" fill="currentColor">
          1
        </text>
        <text x="45" y="16" fontSize="12" fill="currentColor">
          p, кПа
        </text>
        <text x="250" y="176" fontSize="12" fill="currentColor">
          V, л
        </text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">
        На обох позначених точках pV = 100 кПа·л; температура і кількість газу сталі.
      </figcaption>
    </figure>
  );
}

export function LensRayExample() {
  return (
    <figure className="my-3">
      <svg
        viewBox="0 0 300 150"
        role="img"
        aria-label="Збиральна лінза: промені від предмета на відстані 30 сантиметрів перетинаються на відстані 15 сантиметрів"
        className="h-auto w-full"
      >
        <line x1="10" y1="75" x2="290" y2="75" stroke="currentColor" />
        <line x1="150" y1="10" x2="150" y2="140" stroke="currentColor" strokeWidth="2" />
        <path
          d="M60 75 V35 M55 42 L60 35 L65 42"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M195 75 V95 M190 88 L195 95 L200 88"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M60 35 H150 L210 115 M60 35 L210 101.67"
          fill="none"
          stroke="var(--ui-good)"
          strokeWidth="2"
        />
        <circle cx="120" cy="75" r="3" fill="currentColor" />
        <circle cx="180" cy="75" r="3" fill="currentColor" />
        <text x="113" y="94" fontSize="12" fill="currentColor">
          F
        </text>
        <text x="176" y="66" fontSize="12" fill="currentColor">
          F
        </text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">
        Предмет ліворуч на 30 см; F = 10 см. Промені перетинаються на 15 см праворуч: зображення
        дійсне та перевернуте.
      </figcaption>
    </figure>
  );
}

export function PhysicsConcepts({
  openConcepts,
}: {
  openConcepts: ReturnType<typeof topicConcepts>;
}) {
  return (
    <div className="space-y-4">
      {openConcepts.map((concept) => (
        <article key={concept.id} className="ui-card p-4">
          <h3 className="ui-heading text-base">{concept.title}</h3>
          <p className="mt-2 leading-relaxed">{concept.body}</p>
          {'diagram' in concept && concept.diagram === 'lens-signs' && <LensSignDiagram />}
          {'diagram' in concept && concept.diagram === 'motion-graph' && <MotionGraphExample />}
          {'diagram' in concept && concept.diagram === 'gas-graph' && <GasGraphExample />}
          {'diagram' in concept && concept.diagram === 'lens-ray-example' && <LensRayExample />}
          <div className="mt-3 border-l-2 border-mark pl-3 text-sm leading-relaxed">
            <p className="font-medium">{concept.oral[0]}</p>
            <details className="mt-1">
              <summary className="cursor-pointer font-medium text-mark">Звірити відповідь</summary>
              <p className="mt-1 text-ink-2">{concept.oral[1]}</p>
            </details>
          </div>
        </article>
      ))}
    </div>
  );
}
