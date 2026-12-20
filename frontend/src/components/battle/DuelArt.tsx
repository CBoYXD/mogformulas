import { memo, useId } from 'react';
import { Illustration } from '../games/Illustrations';
import type { Badge, Skin } from '../../engine/games/rewards';
import type { WorldMode } from '../../types/curriculum';
import './duelArt.css';

interface DeviceState {
  id: string;
  index: number;
  correctIndex: number;
}

function Terminal({ id, index, correctIndex }: DeviceState) {
  const number = correctIndex || index;
  return (
    <>
      <rect
        x="83"
        y="13"
        width="234"
        height="152"
        rx="13"
        fill={'url(#' + id + 'metal)'}
        stroke="#8bafac"
      />
      <rect x="89" y="18" width="222" height="140" rx="10" fill="#101f27" stroke="#061719" />
      <rect x="94" y="22" width="212" height="131" rx="6" fill="#051c18" stroke="#305946" />
      <path d="M95 47H305" stroke="#548771" />
      {['#ff7878', '#ffc75e', '#62e4a8'].map((color, i) => (
        <circle key={color} cx={108 + 12 * i} cy="35" r="3.5" fill={color} />
      ))}
      <g fill="#8fffc6" fontFamily="var(--font-mono,monospace)">
        <text x="290" y="39" fontSize="11" textAnchor="end">
          1 — 4
        </text>
        <text x="112" y="83" fontSize="24" fontWeight="700">
          {number > 0 ? '› ' + String(number).padStart(2, '0') : '› f(x)'}
        </text>
        {correctIndex ? (
          <path d="M189 73l8 8 17-19" stroke="#8fffc6" strokeWidth="4" fill="none" />
        ) : (
          <rect x={index ? 183 : 214} y="63" width="12" height="22" className="md-cursor" />
        )}
        <path
          d="M112 103h82M205 103h16M112 116h22M145 116h106M112 129h57M180 129h43"
          stroke="#4caa84"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <path d="M283 26L231 149H266L304 62V29Z" fill="#98ffe0" opacity=".045" />
      <path d="M255 26L203 149H212L264 26Z" fill="#98ffe0" opacity=".075" />
    </>
  );
}

function Panel({ id, index, correctIndex }: DeviceState) {
  return (
    <>
      <rect
        x="82"
        y="21"
        width="236"
        height="142"
        rx="15"
        fill={'url(#' + id + 'metal)'}
        stroke="#c4b3ac"
        strokeWidth="2"
      />
      <rect x="88" y="26" width="224" height="130" rx="12" fill="#281f26" stroke="#131418" />
      {[95, 305].map((x) =>
        [35, 147].map((y) => (
          <g key={x * 100 + y}>
            <circle cx={x} cy={y} r="4" fill="#77747c" stroke="#141217" />
            <path d={'M' + (x - 2) + ' ' + (y - 2) + 'l4 4'} stroke="#241813" />
          </g>
        )),
      )}
      <rect x="108" y="35" width="184" height="31" rx="4" fill="#110d12" stroke="#595055" />
      <path
        d="M116 51H131L138 46L146 55L153 51H183L189 46L197 59L205 40L214 53L221 51H242L253 44L263 56L271 51H284"
        fill="none"
        stroke="#ff846f"
        strokeWidth="2.5"
        strokeLinejoin="round"
        className="md-signal"
      />
      {Array.from({ length: 4 }, (_, n) => {
        const x = 131 + n * 46;
        const correct = correctIndex === n + 1;
        const on = correct || index === n + 1;
        return (
          <g key={n} transform={'translate(' + x + ' 101)'}>
            <rect x="-15" y="-26" width="30" height="50" rx="6" stroke="#7f7176" fill="#07090f" />
            <rect
              x="-12"
              y={on ? -23 : -8}
              rx="4"
              width="24"
              height="28"
              fill={'url(#' + id + 'metal)'}
              stroke="#736b70"
            />
            <rect
              x="-8"
              y={on ? -16 : 6}
              width="16"
              height="5"
              fill={correct ? '#6be8b3' : on ? '#ff8062' : '#212229'}
              rx="2"
            />
            <text
              x="0"
              y="41"
              textAnchor="middle"
              fontSize="13"
              fontFamily="var(--font-mono,monospace)"
              fill="#ecdbd4"
            >
              {n + 1}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** A single artwork source for both the matchmaking card and the live round. */
export const DuelArt = memo(function DuelArt({
  world,
  skin,
  badge,
  index = 0,
  correctIndex = 0,
}: {
  world: WorldMode;
  skin?: Skin;
  badge?: Badge;
  index?: number;
  correctIndex?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-md';
  if (world === 'classic' || world === 'treasure')
    return <Illustration mode={world} skin={skin} badge={badge} />;
  const color = world === 'sapper' ? '#ff7567' : '#56eeb6';
  return (
    <svg viewBox="0 0 400 182" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + 'metal'} x2="0" y2="1">
          <stop stopColor="#a8b4c6" />
          <stop offset=".42" stopColor="#585e65" />
          <stop offset="1" stopColor="#343b43" />
        </linearGradient>
        <radialGradient id={id + 'glow'}>
          <stop stopColor={color} stopOpacity=".4" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="95" rx="200" ry="138" fill={'url(#' + id + 'glow)'} />
      {[1, -1].map((side) => (
        <g
          key={side}
          stroke={color}
          transform={'translate(200 91) scale(' + side + ' 1)'}
          opacity=".45"
        >
          <path
            d="M-114 -29H-141L-166 -54H-184M-110 -12H-160M-114 6H-147L-161 20H-189M-114 36H-149L-163 50"
            fill="none"
            strokeWidth="1.6"
          />
          {[
            [-184, -54],
            [-160, -12],
            [-189, 20],
            [-163, 50],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill="#101018" />
          ))}
        </g>
      ))}
      {world === 'sapper' ? (
        <Panel id={id} index={index} correctIndex={correctIndex} />
      ) : (
        <Terminal id={id} index={index} correctIndex={correctIndex} />
      )}
    </svg>
  );
});
