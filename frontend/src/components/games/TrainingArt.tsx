/** Decorative views use no user scores and cannot be mistaken for a live mastery chart. */
export function MarathonArt() {
  return (
    <svg viewBox="0 0 460 115" aria-hidden="true" fill="none">
      <path
        d="M0 115C70 110 110 66 170 74C220 80 255 30 318 30C380 30 410 104 460 115Z"
        fill="var(--art-sage-soft)"
      />
      <path
        d="M60 115C120 108 160 88 215 91C265 94 300 66 350 74C400 82 420 108 440 115Z"
        fill="var(--art-sage)"
      />
      <path
        d="M130 115C200 102 260 106 310 98C360 92 400 108 425 115Z"
        fill="var(--art-sage-deep)"
      />
      <path
        d="M22 109C40 106 52 100 70 96C95 90 110 78 142 80C180 83 200 90 232 68C262 48 285 32 318 30"
        stroke="var(--art-sage-deep)"
        strokeWidth="2.5"
        strokeDasharray="4 7"
        strokeLinecap="round"
      />
      <path d="M318 30V5" stroke="var(--art-sand-deep)" strokeWidth="3" strokeLinecap="round" />
      <path d="M319 4L345 11L319 18Z" fill="var(--art-rose)" />
      {[
        [70, 96],
        [142, 80],
        [232, 68],
        [318, 30],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="6"
          fill="var(--art-paper)"
          stroke="var(--art-sage-deep)"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

// A 3:2 Lissajous figure, traced once as the daily challenge appears.
const track = Array.from({ length: 241 }, (_, i) => {
  const t = (i * Math.PI) / 120;
  return (
    (i ? 'L' : 'M') +
    (80 + 51 * Math.cos(3 * t)).toFixed(2) +
    ' ' +
    (80 + 45 * Math.sin(2 * t)).toFixed(2)
  );
}).join('');

export function PuzzleArt() {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" className="th-puzzle" fill="none">
      <g stroke="currentColor" opacity=".48">
        <circle cx="80" cy="80" r="69" strokeDasharray="1 5" strokeWidth="2" />
        <path
          d="M4 80H156M80 4V156M29 30V130M131 30V130M26 35H134M26 125H134"
          strokeDasharray="5 3"
        />
      </g>
      <path d={track} stroke="currentColor" strokeWidth="10" opacity=".08" />
      <path
        d={track}
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        pathLength="1"
        className="th-trace"
      />
      <circle
        cx="131"
        cy="80"
        r="4"
        fill="var(--ui-sheet)"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <g transform="translate(119 117) rotate(10)">
        <rect
          x="-17"
          y="-17"
          width="34"
          height="34"
          rx="10"
          fill="var(--ui-warn)"
          stroke="var(--ui-sheet)"
          strokeWidth="3"
        />
        <path
          d="M-5 -4C-5 -11 6 -11 5 -5C5 -1 0 -1 0 3M0 8V8.3"
          stroke="var(--ui-sheet)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
