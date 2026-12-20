import { memo, useId } from 'react';
import type { GameMode } from '../../engine/games/engine';
import { BADGES, CHESTS, type Skin, type Badge } from '../../engine/games/rewards';

type Motif = Exclude<GameMode, 'daily'>;

const lights: Record<Motif, string> = {
  classic: '#80a9e5',
  blitz: '#ffb944',
  survival: '#ff647f',
  lab: '#ac8bff',
  reactor: '#3aded5',
  treasure: '#5e91fc',
};

function Gradient({
  id,
  colors,
  horizontal = false,
}: {
  id: string;
  colors: string[];
  horizontal?: boolean;
}) {
  return (
    <linearGradient
      id={id}
      x1="0"
      y1="0"
      x2={horizontal ? '100%' : '0'}
      y2={horizontal ? '0' : '100%'}
    >
      {colors.map((color, i) => (
        <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  );
}

function Book({ id }: { id: string }) {
  return (
    <g transform="translate(200 89)">
      <defs>
        <Gradient id={id + 'cover'} colors={['#5371a2', '#1c335c', '#0f1c33']} />
        <Gradient id={id + 'paper'} colors={['#dce5fa', '#f7f9ff', '#aabfe3']} />
      </defs>
      <g transform="rotate(-9)">
        <rect
          x="-91"
          y="-49"
          width="182"
          height="115"
          rx="9"
          fill={'url(#' + id + 'cover)'}
          stroke="#7698cd"
        />
        {[0, 1, 2].map((n) => (
          <rect
            key={n}
            x="-87"
            y={-50 - n * 3}
            width="174"
            height="110"
            rx="7"
            fill="#b4c2d4"
            stroke="#637897"
          />
        ))}
        <rect
          x="-90"
          y="-60"
          width="180"
          height="113"
          rx="8"
          fill={'url(#' + id + 'paper)'}
          stroke="#e5ecfc"
          strokeWidth="2"
        />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={'M-82 ' + (i * 10 - 50) + ' h164'}
            stroke="#6484b6"
            strokeOpacity=".18"
          />
        ))}
        <path d="M-67 -60V53" stroke="#e07c61" strokeOpacity=".6" />
        <path
          d="M-45 6V-40L44 6Z"
          fill="#3877ce19"
          stroke="#1a4480"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M-45 -2h8v8M27 6a16 16 0 0 1 2-8" fill="none" stroke="#1a4480" />
        <g fontFamily="Georgia,serif" fontStyle="italic" fill="#1a396a" textAnchor="middle">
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
          <path d="M-6 -73H6V52L0 71L-6 52Z" fill="#ecd1ab" />
          <path d="M-6 -73H6V52L2 49L-2 52L-6 49Z" fill={'url(#' + id + 'band)'} />
          <path d="M-2 65H2L0 71Z" fill="#15243c" />
          <rect x="-6" y="-75" width="12" height="12" rx="3" fill="#be5946" />
          <rect x="-7" y="-66" width="14" height="10" fill={'url(#' + id + 'silver)'} />
        </g>
      </g>
    </g>
  );
}

function Stopwatch({ id }: { id: string }) {
  return (
    <g transform="translate(200 98) rotate(12)">
      <g stroke="#ffbd59" fill="none">
        <path d="M-143 -12H-85M-116 8h57M-104 28h29M64 -12h30M87 -27h30" opacity=".36" />
        <path d="M-102 -21h17M-130 19h34M79 13h44" opacity=".85" />
      </g>
      <rect x="-10" y="-77" width="20" height="22" fill={'url(#' + id + 'band)'} />
      <rect x="-16" y="-83" width="32" height="12" rx="4" fill={'url(#' + id + 'band)'} />
      <rect
        x="-10"
        y="-76"
        width="20"
        height="15"
        rx="4"
        transform="rotate(44)"
        fill={'url(#' + id + 'silver)'}
      />
      <circle r="66" fill="#7c471d" stroke="#ffc571" strokeWidth="1.4" />
      <circle r="64" fill={'url(#' + id + 'gold)'} />
      <circle r="58" fill="#1f170e" stroke="#683512" strokeWidth="3" />
      <circle r="54" fill="#321e09" stroke="#febe57" strokeOpacity=".6" />
      {Array.from({ length: 48 }, (_, n) => (
        <path
          key={n}
          transform={'rotate(' + n * 7.5 + ')'}
          d={n % 4 === 0 ? 'M0 -50v7' : 'M0 -50v3'}
          stroke={n % 4 === 0 ? '#ffc255' : '#96734b'}
          strokeWidth={n % 4 === 0 ? 2 : 1}
        />
      ))}
      <circle r="39" fill="none" stroke="#ffd28c" strokeOpacity=".2" />
      <g className="mg-hand">
        <path d="M0 -54L2 -33L-2 -33Z" fill="#fffde3" />
      </g>
      <path
        d="M8 -34L-22 6H-4L-8 34L22 -6H5Z"
        fill={'url(#' + id + 'gold)'}
        stroke="#fff1b4"
        strokeLinejoin="round"
        className="mg-bolt"
      />
    </g>
  );
}

const facets: [string, string][] = [
  ['M0 -28L-22 -49L-27 -26Z', '#ffb5c7'],
  ['M-22 -49L-46 -44L-27 -26Z', '#ff728a'],
  ['M-46 -44L-61 -22L-27 -26Z', '#ffcdd7'],
  ['M-61 -22L-55 3L-27 -26Z', '#fe6b88'],
  ['M-55 3L-23 10L-27 -26Z', '#bd103f'],
  ['M-27 -26L-23 10L0 -28Z', '#ee3556'],
  ['M-23 10L0 -28L0 13Z', '#fe4c6b'],
  ['M-55 3L0 57L-23 10Z', '#8f1033'],
  ['M-23 10L0 57L0 13Z', '#db1944'],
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
          opacity={n === 0 ? 1 : 0.63}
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
                    fill="#5f082b"
                    opacity=".24"
                  />
                )}
                <path
                  d="M0 -28L-22 -49L-46 -44L-61 -22L-55 3L0 57"
                  fill="none"
                  stroke="#ffabb2"
                  strokeWidth="1.4"
                />
              </g>
            ))}
            <path
              d="M-33 -45V-16M-46 -31H-19"
              stroke="#fff5ee"
              strokeLinecap="round"
              strokeWidth="2.4"
            />
          </g>
        </g>
      ))}
    </g>
  );
}

const spectrum = ['#fc6481', '#ff9752', '#ffd863', '#77e6a7', '#68c9ff', '#a08bff', '#db8efa'];

function Prism({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={id + 'glass'} x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#8cb8fb" />
          <stop offset=".28" stopColor="#ece7ff" />
          <stop offset=".38" stopColor="#94beeb" />
          <stop offset=".5" stopColor="#6762a6" />
          <stop offset=".82" stopColor="#2d2b66" />
          <stop offset="1" stopColor="#9181fe" />
        </linearGradient>
        <linearGradient id={id + 'light'}>
          <stop stopColor="#eeeeff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      <path
        d="M108 139L191 12L274 139L191 157Z"
        fill={'url(#' + id + 'glass)'}
        stroke="#ccbffa"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M191 12V157L274 139Z" fill="#413a81" fillOpacity=".6" stroke="#d6dcff" />
      <path
        d="M109 139L191 121L273 139L191 157Z"
        fill="#aca2ea"
        fillOpacity=".5"
        stroke="#d6dcff"
      />
      <path d="M115 137L190 21L185 39Z" fill="#fff" opacity=".6" />
      <path d="M191 12L199 88L191 155Z" fill="#effaff" opacity=".5" />
      <g className="mg-light">
        <path d="M2 140L146 80" fill="none" stroke={'url(#' + id + 'light)'} strokeWidth="4" />
        {spectrum.map((color, i) => (
          <path
            key={color}
            d={'M146 80L236 ' + (82 + i * 2.2) + 'L400 ' + (102 + i * 16)}
            stroke={color}
            fill="none"
            strokeWidth="2.5"
          />
        ))}
        <path d="M146 80L236 82L244 97Z" fill="#fff" opacity=".45" />
        <circle cx="146" cy="80" r="4.5" fill="white" />
      </g>
    </g>
  );
}

function Core({ id, heat }: { id: string; heat: number }) {
  const color = heat >= 75 ? '#ff7069' : heat >= 50 ? '#ffbb49' : '#36f7d1';
  return (
    <g transform="translate(200 91)">
      <defs>
        <radialGradient id={id + 'cell'}>
          <stop stopColor="#e2ffff" />
          <stop offset=".28" stopColor={color} />
          <stop offset=".65" stopColor={color} stopOpacity=".3" />
          <stop offset="1" stopColor={color} stopOpacity=".05" />
        </radialGradient>
      </defs>
      {[-1, 1].map((n) => (
        <g key={n} transform={'scale(' + n + ' 1)'}>
          <path
            d="M-160 0H-92L-64 -26M-140 17H-94L-63 46M-130 -25H-99L-74 -51"
            fill="none"
            stroke={color}
            strokeOpacity=".31"
          />
          <circle cx="-92" cy="0" r="3" stroke={color} fill="#0a2224" />
        </g>
      ))}
      <circle r="76" fill="#122630" stroke="#4a707b" strokeWidth="2" />
      <circle
        r="71"
        stroke={'url(#' + id + 'silver)'}
        strokeWidth="7"
        strokeDasharray="33.5 3.67"
        fill="#060d14"
      />
      <circle
        r="57"
        stroke={color}
        strokeWidth="6"
        strokeDasharray="3 4.46"
        fill="none"
        className="mg-rotor"
      />
      <circle r="50" fill={'url(#' + id + 'cell)'} stroke="#678394" strokeWidth="2" />
      <g className="mg-rotor">
        {[0, 60, 120].map((n) => (
          <ellipse
            key={n}
            rx="16"
            ry="42"
            transform={'rotate(' + n + ')'}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
        ))}
        <circle cx="0" cy="-42" r="4" fill="#fff" />
      </g>
      <circle r="10" fill="#efffff" className="mg-heart" />
    </g>
  );
}

function Chest({
  id,
  skin,
  fullness,
  badge,
}: {
  id: string;
  skin: Skin;
  fullness: number;
  badge?: Badge;
}) {
  const theme = CHESTS[skin];
  const gold = 'url(#' + id + 'gold)';
  const band = 'url(#' + id + 'band)';
  const box = 'url(#' + id + 'chest)';
  return (
    <g transform="translate(200 96)">
      <defs>
        <Gradient id={id + 'chest'} colors={[theme.highlight, theme.body, theme.body, '#101427']} />
        <radialGradient id={id + 'shine'}>
          <stop stopColor="#fff4b6" />
          <stop offset=".45" stopColor="#ffe07b" stopOpacity=".5" />
          <stop offset="1" stopColor="#feb44d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g>
        <path
          d="M-80 -8V-50Q-80 -77 -55 -77H55Q80 -77 80 -50V-8Z"
          fill={box}
          stroke={gold}
          strokeWidth="5"
        />
        <path
          d="M-70 -15V-49Q-70 -65 -50 -65H50Q70 -65 70 -49V-15Z"
          fill="#0e1734"
          stroke={band}
          strokeWidth="2"
        />
        {[-55, 55].map((x) => (
          <path key={x} d={'M' + x + ' -66v51'} stroke={gold} strokeWidth="5" />
        ))}
        <ellipse opacity={fullness} cy="-14" rx="109" ry="59" fill={'url(#' + id + 'shine)'} />
        <path
          d="M-50 -2L-75 -65L-29 -24L-20 -78L11 -26L56 -71L37 -11Z"
          fill="#fff2a1"
          opacity={0.2 * fullness}
        />
      </g>
      <g className="mg-coins" opacity={fullness}>
        {[-96, 15, 93].map((x, i) => (
          <g
            key={x}
            transform={
              'translate(' + x + ' ' + (i === 1 ? -56 : -35) + ') rotate(' + (i - 1) * 31 + ')'
            }
          >
            <ellipse rx="9" ry="12" fill="#7e441e" stroke="#f9c767" strokeWidth="2" />
            <ellipse cx="-2" rx="8" ry="12" fill={gold} stroke="#fff6ae" />
            <ellipse cx="-2" rx="5" ry="8" fill="none" stroke="#a46219" strokeWidth="1.4" />
          </g>
        ))}
      </g>
      <path d="M-85 0L-75 -20H75L85 0Z" fill="#703300" stroke="#fcb644" strokeWidth="4" />
      {Array.from({ length: Math.ceil(26 * fullness) }, (_, j) => {
        const i = 25 - j;
        const x = ((i * 37) % 139) - 69;
        const y = -2 - (1 - Math.abs(x) / 90) * 34 * (1 - i / 27);
        return (
          <ellipse
            key={i}
            rx="12"
            ry="5.8"
            transform={'translate(' + x + ' ' + y + ') rotate(' + (((i * 17) % 60) - 30) + ')'}
            fill={gold}
            stroke="#a75a20"
          />
        );
      })}
      <rect x="-84" y="1" width="168" height="56" rx="7" fill={box} stroke={gold} strokeWidth="5" />
      {[-65, 65].map((x) => (
        <g key={x} transform={'translate(' + x + ' 0)'}>
          <rect x="-8" y="0" width="16" height="57" fill={band} />
          {[12, 43].map((y) => (
            <circle key={y} cy={y} r="3.5" fill={gold} stroke="#855014" />
          ))}
        </g>
      ))}
      <rect x="-88" y="-5" width="176" height="10" fill={gold} rx="3" />
      <path d="M0 0L22 21L0 43L-22 21Z" fill="#392515" stroke={gold} strokeWidth="5" />
      <path d="M0 8L13 21L0 34L-13 21Z" fill={theme.jewel} />
      <path d="M0 8L13 21H-13Z" fill="white" opacity=".6" />
      <path d="M0 34L13 21H0Z" fill="#2d1a54" opacity=".4" />
      {badge && (
        <g>
          <circle cy="21" r="17" fill="#0d1929" stroke={gold} strokeWidth="3" />
          <text
            x="0"
            y="29"
            fontFamily="Georgia, serif"
            fontSize="27"
            textAnchor="middle"
            fill="#ffe392"
          >
            {BADGES[badge].mark}
          </text>
        </g>
      )}
      {[-104, 104].map((x) => (
        <g key={x} transform={'translate(' + x + ' 56)'}>
          {[0, 1, 2, 3].slice(0, Math.ceil(fullness * 4)).map((i) => (
            <ellipse
              key={i}
              cx={i % 2 ? -3 : 1}
              cy={-i * 4}
              rx="16"
              ry="5"
              fill={gold}
              stroke="#9e5d13"
            />
          ))}
        </g>
      ))}
      <g className="mf-laurel" fill={gold} stroke={band}>
        {[-1, 1].map((side) => (
          <g transform={'scale(' + side + ' 1)'} key={side}>
            <path d="M65 68Q133 67 135 -34" strokeWidth="2" fill="none" />
            {[0, 1, 2, 3, 4, 5].map((leaf) => (
              <g
                key={leaf}
                transform={
                  'translate(' +
                  (132 - leaf ** 2 * 1.65) +
                  ' ' +
                  (leaf * 15 - 26) +
                  ') rotate(' +
                  leaf * 10 +
                  ')'
                }
              >
                <path d="M0 7Q-16 0 -11 -11Q-3 -8 0 7M1 6Q3 -8 15 -11Q17 2 1 6" />
              </g>
            ))}
          </g>
        ))}
      </g>
    </g>
  );
}

/** The same accessible button label and illustration work with or without motion/WebGL. */
export const Illustration = memo(function Illustration({
  mode,
  skin = 'midnight',
  heat = 0,
  fullness = 1,
  badge,
}: {
  mode: Motif;
  skin?: Skin;
  heat?: number;
  fullness?: number;
  badge?: Badge;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-mg';
  return (
    <svg className="mg-art" viewBox="0 0 400 182" aria-hidden="true" focusable="false">
      <defs>
        <Gradient
          id={id + 'gold'}
          colors={['#fff7bd', '#ffd464', '#d38821', '#ffdf6e', '#ba6815']}
        />
        <Gradient
          id={id + 'band'}
          horizontal
          colors={['#8f5006', '#ffe485', '#ffb32e', '#985715']}
        />
        <Gradient
          id={id + 'silver'}
          colors={['#eef7ff', '#809fae', '#3d576d', '#7d9dac', '#b3d0de']}
        />
        <radialGradient id={id + 'glow'}>
          <stop stopColor={lights[mode]} stopOpacity=".33" />
          <stop offset="1" stopColor={lights[mode]} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + 'shadow'}>
          <stop stopColor="black" stopOpacity=".7" />
          <stop offset="1" stopColor="black" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="95" rx="196" ry="152" fill={'url(#' + id + 'glow)'} />
      <ellipse cx="200" cy="158" rx="130" ry="20" fill={'url(#' + id + 'shadow)'} />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <path
          key={n}
          className="mg-spark"
          d="M-4 0L-1 -1L0 -5L1 -1L4 0L1 1L0 5L-1 1Z"
          fill={lights[mode]}
          style={{ animationDelay: -n * 0.45 + 's' }}
          transform={
            'translate(' +
            (n % 2 ? 310 + n * 9 : 94 - n * 11) +
            ' ' +
            (32 + ((n * 59) % 107)) +
            ') scale(' +
            (n % 3 === 0 ? 1 : 0.6) +
            ')'
          }
        />
      ))}
      {mode === 'classic' && <Book id={id} />}
      {mode === 'blitz' && <Stopwatch id={id} />}
      {mode === 'survival' && <Hearts />}
      {mode === 'lab' && <Prism id={id} />}
      {mode === 'reactor' && <Core id={id} heat={heat} />}
      {mode === 'treasure' && <Chest id={id} skin={skin} fullness={fullness} badge={badge} />}
    </svg>
  );
});
