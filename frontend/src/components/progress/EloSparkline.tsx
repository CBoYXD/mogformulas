import { useEffect, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { createCompetitionClient } from '../../services/competition';
import type { DuelHistoryItem } from '../../types/competition';

export function EloSparkline({
  uid,
  currentRating,
}: {
  uid: string;
  currentRating: number;
}) {
  const [matches, setMatches] = useState<DuelHistoryItem[]>([]);

  useEffect(() => {
    const ctrl = new AbortController();
    const client = createCompetitionClient(uid);
    client
      .history(ctrl.signal)
      .then((res) => setMatches(res.matches.filter((m) => m.delta !== null).slice(0, 20)))
      .catch(() => setMatches([]));
    return () => ctrl.abort();
  }, [uid]);

  // Reconstruct rating series chronologically ending at currentRating.
  const chronological = [...matches].reverse();
  const points: number[] = [];
  let cursor = currentRating;
  for (const m of matches) {
    points.unshift(cursor);
    cursor -= m.delta ?? 0;
  }
  points.unshift(cursor);

  const width = 320;
  const height = 74;
  const pad = 8;
  const min = Math.min(...points) - 10;
  const max = Math.max(...points) + 10;
  const span = Math.max(1, max - min);
  const netDelta = points.length >= 2 ? points[points.length - 1] - points[0] : 0;

  const coords = points.map((value, idx) => {
    const x =
      points.length <= 1
        ? width / 2
        : pad + (idx / (points.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return { x, y, value };
  });
  const polyline = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <section className="ui-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="ui-heading flex items-center gap-2 text-base">
          <TrendingUp size={18} className="text-mark" aria-hidden="true" />
          Динаміка ELO
        </h2>
        <div className="flex items-baseline gap-2 text-sm tabular-nums">
          <span className="text-lg font-bold text-mark">{currentRating}</span>
          {chronological.length > 0 && (
            <span className={netDelta >= 0 ? 'text-xs font-semibold text-good' : 'text-xs font-semibold text-bad'}>
              {netDelta >= 0 ? `+${netDelta}` : netDelta} за {chronological.length} мат.
            </span>
          )}
        </div>
      </div>

      {chronological.length === 0 ? (
        <p className="mt-2.5 text-sm text-ink-2">
          Зіграйте першу рейтингову дуель, щоб побачити графік росту ELO.
        </p>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mt-3 h-[74px] w-full overflow-visible"
          role="img"
          aria-label={`Графік ELO: ${currentRating}`}
        >
          <polyline
            fill="none"
            stroke="var(--ui-mark)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
          {coords.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === coords.length - 1 ? 4 : 2.5}
              fill={i === coords.length - 1 ? 'var(--ui-mark)' : 'var(--ui-sheet)'}
              stroke="var(--ui-mark)"
              strokeWidth="1.5"
            />
          ))}
        </svg>
      )}
    </section>
  );
}
