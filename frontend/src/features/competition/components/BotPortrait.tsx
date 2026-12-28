import { useId } from 'react';
import type { BotProfile } from '../engine/botDuel';

const helmets = {
  timi: (
    <>
      <path d="M30 19 26 8" strokeWidth="3" />
      <circle cx="25" cy="7" r="4" />
    </>
  ),
  olenka: (
    <ellipse
      cx="32"
      cy="12"
      rx="16"
      ry="6"
      transform="rotate(-8 32 12)"
      strokeWidth="3"
      fill="none"
    />
  ),
  maksym: <path d="M16 27 9 8 28 17M48 27 55 8 36 17" />,
  sofiia: <path d="m32 2 9 11-9 9-9-9z M14 7v9M9.5 11.5h9M52 10v6M49 13h6" />,
  artem: <path d="m35 2-15 14 10 1-5 10 20-16-11 1z" />,
  newton: <path d="M16 19 14 5l11 8 7-11 7 11L50 5l-2 14z" />,
};

export function BotPortrait({
  bot,
  size = 46,
}: {
  bot: Pick<BotProfile, 'color' | 'id'>;
  size?: number;
}) {
  const id = useId();
  const { color, id: name } = bot;
  const round = name === 'olenka' || name === 'timi';
  return (
    <svg
      className="cp-portrait"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0.25" y1="0" y2="1">
          <stop stopColor="white" />
          <stop offset=".38" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity=".72" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="64" height="64" rx="17" fill={color} opacity=".14" />
      <g fill={color} stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        {helmets[name]}
        <rect x="4" y="29" width="56" height="15" rx="4" />
      </g>
      <rect x="10" y="16" width="44" height="39" rx={round ? 19 : 12} fill="#141b32" />
      <rect x="9" y="15" width="46" height="39" rx={round ? 19 : 12} fill={`url(#${id})`} />
      <rect x="14" y="22" width="36" height="25" rx={round ? 13 : 9} fill="#141a2d" />
      <path
        d="M19 28q1-3 7-3h13"
        stroke="white"
        opacity=".28"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <g
        stroke={name === 'timi' ? '#ddedff' : color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="cp-eyes"
      >
        {name === 'newton' || name === 'artem' ? (
          <path d="m21 32 6 3-6 3m22-6-6 3 6 3" />
        ) : name === 'olenka' || name === 'sofiia' ? (
          <path d="M21 36q3-7 6 0m10 0q3-7 6 0" />
        ) : (
          <path d="M25 32v5M39 32v5" />
        )}
      </g>
      {name === 'maksym' || name === 'timi' ? (
        <path d="M29 40q3 3 6 0" stroke="white" strokeWidth="1.7" strokeLinecap="round" />
      ) : null}
    </svg>
  );
}
