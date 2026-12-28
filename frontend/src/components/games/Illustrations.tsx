import { memo } from 'react';
import type { GameMode } from '../../engine/games/engine';

type Motif = Exclude<GameMode, 'daily'>;

/** Shared by the game tiles in both themes. The --art-* colors live in games.css. */
function Book() {
  return (
    <g transform="translate(200 89) rotate(-9)">
      <rect x="-91" y="-49" width="182" height="113" rx="9" fill="var(--art-blue-deep)" />
      <rect x="-88" y="-55" width="176" height="112" rx="8" fill="var(--art-blue-soft)" />
      <rect
        x="-90"
        y="-60"
        width="180"
        height="112"
        rx="8"
        fill="var(--art-paper)"
        stroke="var(--art-blue)"
        strokeWidth="1.5"
      />
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          d={'M-82 ' + (i * 10 - 50) + ' h164'}
          stroke="var(--art-blue)"
          strokeOpacity=".25"
        />
      ))}
      <path d="M-67 -60V52" stroke="var(--art-rose)" />
      <path
        d="M-45 6V-40L44 6Z"
        fill="var(--art-blue-soft)"
        stroke="var(--art-blue-deep)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M-45 -2h8v8M27 6a16 16 0 0 1 2-8" fill="none" stroke="var(--art-blue-deep)" />
      <g fontFamily="Georgia,serif" fontStyle="italic" fill="var(--art-line)" textAnchor="middle">
        <text x="-54" y="-14" fontSize="15">
          a
        </text>
        <text y="19" fontSize="15">
          b
        </text>
        <text x="6" y="-22" fontSize="15">
          c
        </text>
        <text y="42" fontSize="21">
          a² + b² = c²
        </text>
      </g>
      <g className="mg-pencil" transform="translate(79 -2) rotate(29)">
        <path d="M-6 -73H6V52L0 71L-6 52Z" fill="var(--art-sand-soft)" />
        <path d="M-6 -60H6V52L2 49L-2 52L-6 49Z" fill="var(--art-sand)" />
        <path d="M-2 65H2L0 71Z" fill="var(--art-line)" />
        <rect x="-6" y="-75" width="12" height="13" rx="3" fill="var(--art-rose)" />
        <rect x="-6" y="-66" width="12" height="9" fill="var(--art-blue)" />
      </g>
    </g>
  );
}

function Stopwatch() {
  return (
    <g transform="translate(200 98) rotate(12)">
      <path
        d="M-138 -12H-84M-116 8h34M-108 28h26M84 -27h28M82 13h36"
        stroke="var(--art-sand)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="-9" y="-77" width="18" height="20" fill="var(--art-sand-deep)" />
      <rect x="-16" y="-84" width="32" height="13" rx="4" fill="var(--art-sand)" />
      <rect
        x="-10"
        y="-76"
        width="20"
        height="15"
        rx="4"
        transform="rotate(44)"
        fill="var(--art-sand-deep)"
      />
      <circle r="66" fill="var(--art-sand-deep)" />
      <circle r="63" fill="var(--art-sand)" />
      <circle r="54" fill="var(--art-paper)" />
      {Array.from({ length: 12 }, (_, n) => (
        <path
          key={n}
          transform={'rotate(' + n * 30 + ')'}
          d="M0 -49v7"
          stroke="var(--art-line)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
      <path
        d="M8 -34L-22 6H-4L-8 34L22 -6H5Z"
        fill="var(--art-sand)"
        stroke="var(--art-sand-deep)"
        strokeWidth="2"
        strokeLinejoin="round"
        className="mg-bolt"
      />
    </g>
  );
}

const facets: [string, string][] = [
  ['M0 -28L-22 -49L-27 -26Z', 'var(--art-rose-soft)'],
  ['M-22 -49L-46 -44L-27 -26Z', 'var(--art-rose)'],
  ['M-46 -44L-61 -22L-27 -26Z', 'var(--art-rose-soft)'],
  ['M-61 -22L-55 3L-27 -26Z', 'var(--art-rose)'],
  ['M-55 3L-23 10L-27 -26Z', 'var(--art-rose-deep)'],
  ['M-27 -26L-23 10L0 -28Z', 'var(--art-rose)'],
  ['M-23 10L0 -28L0 13Z', 'var(--art-rose)'],
  ['M-55 3L0 57L-23 10Z', 'var(--art-rose-deep)'],
  ['M-23 10L0 57L0 13Z', 'var(--art-rose)'],
];

function Hearts() {
  return (
    <g transform="translate(200 88)">
      {[-1, 1, 0].map((n) => (
        <g
          key={n}
          transform={
            'translate(' +
            n * 86 +
            ' ' +
            Math.abs(n) * 4 +
            ') scale(' +
            (n === 0 ? 1.12 : 0.55) +
            ') rotate(' +
            n * 17 +
            ')'
          }
        >
          <g className="mg-heart">
            {[1, -1].map((side) => (
              <g key={side} transform={'scale(' + side + ' 1)'}>
                {facets.map(([d, fill]) => (
                  <path d={d} key={d} fill={fill} stroke={fill} strokeWidth=".7" />
                ))}
                {side < 0 && (
                  <path
                    d="M0 -28L-22 -49L-46 -44L-61 -22L-55 3L0 57Z"
                    fill="var(--art-rose-deep)"
                    opacity=".28"
                  />
                )}
              </g>
            ))}
          </g>
        </g>
      ))}
    </g>
  );
}

const spectrum = [
  'var(--art-rose)',
  'color-mix(in srgb, var(--art-rose) 50%, var(--art-sand))',
  'var(--art-sand)',
  'var(--art-sage)',
  'var(--art-blue)',
  'color-mix(in srgb, var(--art-blue) 50%, var(--art-lilac))',
  'var(--art-lilac)',
];

function Prism() {
  return (
    <g>
      <path d="M108 139L191 12V157Z" fill="var(--art-lilac)" />
      <path d="M191 12V157L274 139Z" fill="var(--art-lilac-deep)" />
      <path d="M109 139L191 121L273 139L191 157Z" fill="var(--art-lilac-soft)" opacity=".3" />
      <path d="M108 139L191 12L168 152Z" fill="var(--art-lilac-soft)" />
      <g className="mg-light" fill="none" strokeLinecap="round">
        <path d="M44 122L146 80" stroke="var(--art-sand)" strokeWidth="4" />
        {spectrum.map((color, i) => (
          <path
            key={color}
            d={'M236 ' + (82 + i * 2.4) + 'L352 ' + (92 + i * 11)}
            stroke={color}
            strokeWidth="4"
          />
        ))}
        <path d="M146 80L236 80L239 99Z" fill="var(--art-paper)" opacity=".6" />
      </g>
    </g>
  );
}

function Core({ heat }: { heat: number }) {
  const tone = heat >= 75 ? 'rose' : heat >= 50 ? 'sand' : 'sage';
  const color = 'var(--art-' + tone + ')';
  const deep = 'var(--art-' + tone + '-deep)';
  return (
    <g transform="translate(200 91)">
      {[-1, 1].map((n) => (
        <g key={n} transform={'scale(' + n + ' 1)'} stroke="var(--art-blue)" strokeWidth="2">
          <path d="M-150 0H-92L-64 -26M-134 24H-94L-63 46M-126 -25H-99L-74 -51" fill="none" />
          <circle cx="-150" cy="0" r="4" fill={color} />
        </g>
      ))}
      <circle r="76" fill="var(--art-blue-deep)" />
      <circle
        r="69"
        stroke="var(--art-blue)"
        strokeWidth="7"
        strokeDasharray="32.46 3.67"
        fill="none"
      />
      <circle r="59" fill="var(--art-paper)" />
      <circle
        r="53"
        stroke={color}
        strokeWidth="4"
        strokeDasharray="4 4.325"
        fill="none"
        className="mg-rotor"
      />
      <g className="mg-rotor">
        {[0, 60, 120].map((n) => (
          <ellipse
            key={n}
            rx="16"
            ry="42"
            transform={'rotate(' + n + ')'}
            fill="none"
            stroke={deep}
            strokeWidth="2"
          />
        ))}
        <circle cx="0" cy="-42" r="4.5" fill={deep} />
      </g>
      <circle r="11" fill={color} stroke={deep} strokeWidth="2" className="mg-heart" />
    </g>
  );
}

/** The same accessible button label and illustration work with or without motion/WebGL. */
export const Illustration = memo(function Illustration({
  mode,
  heat = 0,
}: {
  mode: Motif;
  heat?: number;
}) {
  return (
    <svg className="mg-art" viewBox="0 0 400 182" aria-hidden="true" focusable="false">
      <ellipse cx="200" cy="164" rx="104" ry="9" fill="#000" opacity=".08" />
      {mode === 'classic' && <Book />}
      {mode === 'blitz' && <Stopwatch />}
      {mode === 'survival' && <Hearts />}
      {mode === 'lab' && <Prism />}
      {mode === 'reactor' && <Core heat={heat} />}
    </svg>
  );
});
