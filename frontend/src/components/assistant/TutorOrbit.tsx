import { useId } from 'react';

export function TutorOrbit() {
  const gradient = useId();
  return (
    <svg className="tutor-orbit" viewBox="0 0 180 140" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--ui-sky)" />
          <stop offset="0.5" stopColor="var(--ui-iris)" />
          <stop offset="1" stopColor="var(--ui-good)" />
        </linearGradient>
      </defs>
      <g transform="translate(90 70)">
        <g className="tutor-rings">
          {Array.from({ length: 22 }, (_, i) => (
            <ellipse
              key={i}
              transform={'rotate(' + i * 16.36 + ') translate(0 -17)'}
              rx="35"
              ry="46"
              stroke={'url(#' + gradient + ')'}
              strokeWidth="1.15"
              opacity={0.38 + (i % 6) * 0.08}
            />
          ))}
        </g>
        <path d="M0-18 Q2-3 18 0 Q2 3 0 18 Q-2 3-18 0 Q-2-3 0-18Z" fill="var(--ui-iris)" />
      </g>
      <path d="m153 13 2.5 8 8 2.5-8 2.5-2.5 8-2.5-8-8-2.5 8-2.5Z" fill="var(--ui-mark)" />
      <path d="m20 87 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="var(--ui-good)" />
    </svg>
  );
}
