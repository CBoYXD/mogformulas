import { useId, type ReactNode } from 'react';
import './competitionBanner.css';

function Podium() {
  const id = useId();
  return (
    <svg viewBox="0 0 340 204" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#f6a031" />
          <stop offset=".31" stopColor="#ffe8a0" />
          <stop offset=".44" stopColor="#ffca5c" />
          <stop offset="1" stopColor="#da7215" />
        </linearGradient>
      </defs>
      <ellipse cx="171" cy="173" rx="134" ry="17" fill="#0e1428" opacity=".16" />
      <g stroke="var(--ui-warn)" opacity=".48" strokeDasharray="3 6">
        <path d="M44 145a126 126 0 0 1 252 0M62 145a108 108 0 0 1 216 0" />
      </g>
      {(
        [
          [2, 88, 125, '#9dbdec'],
          [3, 252, 137, '#eb8d68'],
          [1, 170, 104, '#ffbf50'],
        ] as const
      ).map(([n, x, y, color]) => (
        <g key={n} fill={color} className="cp-stage" style={{ animationDelay: n * 0.09 + 's' }}>
          <path d={`M${x - 40} ${y}l10 -8h60l10 8v${172 - y}h-80z`} />
          <path d={`M${x - 40} ${y}l10 -8h60l10 8z`} fill="white" opacity=".55" />
          <path d={`M${x + 30} ${y}h10v${172 - y}h-10z`} fill="#341415" opacity=".13" />
          <text
            x={x}
            y={(172 + y) / 2 + 8}
            textAnchor="middle"
            fill="#292135"
            fontWeight="700"
            fontSize="24"
          >
            {n}
          </text>
        </g>
      ))}
      <g className="cp-cup">
        <path
          d="M144 33h-19q0 29 29 29m42-29h19q0 29-29 29M170 68v20"
          stroke={`url(#${id})`}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          fill={`url(#${id})`}
          d="M141 25h58c0 32-12 47-29 47s-29-15-29-47ZM154 91q0-6 16-8 16 2 16 8z"
        />
        <rect x="137" y="23" width="66" height="6" rx="3" fill="#ffe193" />
        <rect x="150" y="90" width="40" height="7" rx="2" fill="#403456" />
        <path d="m170 34 4 8 9 1-6.5 6.5 1.5 9-8-4.5-8 4.5 1.5-9L157 43l9-1z" fill="#be650f" />
      </g>
      <g fill="var(--ui-warn)">
        <path d="m95 40 3 9 9 3-9 3-3 9-3-9-9-3 9-3Zm138 27 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
        <circle cx="248" cy="38" r="3" />
        <circle cx="73" cy="99" r="3" />
      </g>
    </svg>
  );
}

function Constellation() {
  return (
    <svg viewBox="0 0 340 204" fill="none" aria-hidden="true">
      <g stroke="var(--ui-iris)" opacity=".62">
        <ellipse
          cx="170"
          cy="102"
          rx="152"
          ry="66"
          transform="rotate(-15 170 102)"
          strokeDasharray="3 5"
        />
        <ellipse cx="170" cy="102" rx="132" ry="44" transform="rotate(22 170 102)" />
        <path d="m109 111 118-33" strokeWidth="2" strokeDasharray="6 6" />
      </g>
      <circle cx="80" cy="63" r="5" fill="#8dc2ff" />
      <circle cx="262" cy="137" r="6" fill="#b89dff" />
      <g className="cp-friend">
        <g transform="translate(101 119) rotate(11)">
          <circle r="49" stroke="#53e8cb" opacity=".5" />
          <circle r="42" fill="#229397" />
          <circle cy="-5" r="41" fill="#6de6cc" />
          <path
            d="M-24-28q10-9 23-9"
            stroke="white"
            opacity=".65"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M-11-9v6M11-9v6M-7 8q7 7 14 0"
            stroke="#15324a"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className="cp-friend">
        <g transform="translate(237 82) rotate(-15)">
          <rect x="-45" y="-47" width="90" height="94" rx="26" stroke="#af96ff" opacity=".6" />
          <rect x="-38" y="-36" width="76" height="76" rx="19" fill="#7155c6" />
          <rect x="-38" y="-41" width="76" height="74" rx="19" fill="#bdabff" />
          <path
            d="M-30-27q2-7 11-7h14"
            stroke="white"
            opacity=".55"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M-19-6q5-10 10 0M9-6q5-10 10 0M-7 6q7 9 14 0"
            stroke="#231e4a"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      </g>
      <path
        d="m178 77-20 25h11l-4 21 20-28h-11Z"
        fill="#ffbd50"
        stroke="#ffe2ac"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CompetitionBanner({
  kind,
  children,
}: {
  kind: 'friends' | 'rank';
  children: ReactNode;
}) {
  return (
    <div className="cp-banner" data-kind={kind}>
      <div>{children}</div>
      {kind === 'friends' ? <Constellation /> : <Podium />}
    </div>
  );
}
