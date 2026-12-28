import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Axis3D,
  ChartNoAxesCombined,
  DraftingCompass,
  Grid2x2,
  Orbit,
  Spline,
  Waves,
  Waypoints,
} from 'lucide-react';
import { courseMap } from '../../data/courses/curriculum';
import type { Position } from '../../engine/progress/lessons';
import { useMotion } from '../../hooks/useMotion';
import {
  AnglePreview,
  IntegralPreview,
  OpticsPreview,
  ProjectilePreview,
  QuadraticPreview,
  SquarePreview,
  VectorPreview,
  WavePreview,
} from './FeaturePlots';

const previews = [
  {
    topicId: 'alg-trig-adv',
    lessonId: 'double-cos',
    label: 'Тригонометрія',
    icon: DraftingCompass,
    color: 'angles',
    plot: AnglePreview,
  },
  {
    topicId: 'alg-integ',
    lessonId: 'method',
    label: 'Інтеграли',
    icon: ChartNoAxesCombined,
    color: 'area',
    plot: IntegralPreview,
  },
  {
    topicId: 'alg-fsu',
    lessonId: 'square',
    label: 'Алгебра',
    icon: Grid2x2,
    color: 'iris',
    plot: SquarePreview,
  },
  {
    topicId: 'alg-quad',
    lessonId: 'quadratic',
    label: 'Рівняння',
    icon: Spline,
    color: 'area',
    plot: QuadraticPreview,
  },
  {
    topicId: 'geo-vec',
    lessonId: 'vectors',
    label: 'Вектори',
    icon: Axis3D,
    color: 'blue',
    plot: VectorPreview,
  },
  {
    topicId: 'phy-kin',
    lessonId: 'projectile',
    label: 'Кінематика',
    icon: Spline,
    color: 'flight',
    plot: ProjectilePreview,
  },
  {
    topicId: 'phy-osc',
    lessonId: 'waves',
    label: 'Хвилі',
    icon: Waves,
    color: 'blue',
    plot: WavePreview,
  },
  {
    topicId: 'phy-kin',
    lessonId: 'rotation',
    label: 'Обертання',
    icon: Orbit,
    color: 'iris',
    plot: VectorPreview,
  },
  {
    topicId: 'phy-opt',
    lessonId: 'refraction',
    label: 'Оптика',
    icon: Waypoints,
    color: 'area',
    plot: OpticsPreview,
  },
  {
    topicId: 'phy-emw',
    lessonId: 'circuit-wave',
    label: 'Електромагнетизм',
    icon: Waves,
    color: 'blue',
    plot: WavePreview,
  },
];

type HighlightProps = { preview: (typeof previews)[number]; open: (position: Position) => void };
const rest = 0.57;

function Highlight({ preview, open }: HighlightProps) {
  const { topicId, lessonId, label, icon: Icon, color, plot: Plot } = preview;
  const lesson = courseMap.get(topicId)?.lessons.find((l) => l.id === lessonId);
  const motion = useMotion();
  const [sample, setSample] = useState(rest);
  const current = useRef(rest);
  const target = useRef(rest);
  const frame = useRef(0);
  useEffect(() => {
    if (!motion) return;
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [motion]);

  // Coalesce pointer events into one animation loop. Stop as soon as the diagram settles.
  function setTarget(next: number) {
    if (!motion) return;
    target.current = next;
    if (frame.current || next === current.current) return;
    let time = performance.now();
    const move = (now: number) => {
      const amount = 1 - Math.exp(-Math.max(0, now - time) / 85);
      time = now;
      const delta = target.current - current.current;
      current.current = Math.abs(delta) < 0.002 ? target.current : current.current + delta * amount;
      setSample(current.current);
      frame.current = current.current === target.current ? 0 : requestAnimationFrame(move);
    };
    frame.current = requestAnimationFrame(move);
  }
  if (!lesson) return null;
  return (
    <button
      className="cr-feature"
      type="button"
      data-plot={color}
      onClick={() => open({ topicId, lessonId, section: 'explain' })}
      onPointerMove={(event) => {
        if (!motion || event.pointerType !== 'mouse') return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        setTarget(Math.max(0, Math.min(1, (event.clientX - left) / width)));
      }}
      onPointerLeave={() => setTarget(rest)}
      onFocus={(event) => {
        if (motion && event.currentTarget.matches(':focus-visible')) setTarget(0.25);
      }}
      onBlur={() => setTarget(rest)}
    >
      <span className="cr-feature-copy">
        <span className="cr-feature-label">
          <Icon size={17} aria-hidden="true" />
          {label}
        </span>
        <strong>{lesson.title}</strong>
        <span className="cr-feature-go">
          До уроку <ArrowUpRight size={17} aria-hidden="true" />
        </span>
      </span>
      <span className="cr-feature-graphic" aria-hidden="true">
        <Plot t={motion ? sample : rest} />
      </span>
    </button>
  );
}

export function FeaturedLessons({
  show,
  topics,
}: {
  show: HighlightProps['open'];
  topics: ReadonlySet<string>;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const motion = useMotion();
  const featured = previews.filter(({ topicId }) => topics.has(topicId)).slice(0, 2);
  if (featured.length < 2) return null;
  return (
    <section aria-label="Вибрані уроки" className="cr-featured">
      <div
        className="cr-highlights"
        ref={rail}
        onScroll={(event) => {
          const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget;
          setActive(scrollLeft > (scrollWidth - clientWidth) / 2 ? 1 : 0);
        }}
      >
        {featured.map((preview) => (
          <Highlight key={preview.lessonId} preview={preview} open={show} />
        ))}
      </div>
      <div className="cr-pages">
        {featured.map(({ label }, i) => (
          <button
            type="button"
            key={label}
            aria-label={'Показати урок · ' + label}
            aria-pressed={active === i}
            onClick={() => {
              const el = rail.current;
              el?.scrollTo({
                left: i ? el.scrollWidth - el.clientWidth : 0,
                behavior: motion ? 'smooth' : 'instant',
              });
            }}
          />
        ))}
      </div>
    </section>
  );
}
