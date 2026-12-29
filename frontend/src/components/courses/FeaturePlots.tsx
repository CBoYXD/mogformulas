import { memo, useId } from 'react';
import { arc, polar } from './angleGeometry';
import { segmentPath } from './labUi';

type Sample = { t: number };
const radius = 92;
const paper = 'var(--back)';
const ink = 'var(--ink)';

const Dial = memo(function Dial() {
  return (
    <>
      <g stroke="currentColor" strokeWidth="1.15" strokeOpacity=".48">
        {Array.from({ length: 15 }, (_, i) => (
          <ellipse key={i} rx={radius} ry="51" transform={`rotate(${i * 12})`} />
        ))}
      </g>
      <g stroke={ink} strokeWidth="1.5" strokeOpacity=".65" strokeLinejoin="round">
        <circle r={radius} />
        <path d="M-120 0H122m-7-4 7 4-7 4 M0 106V-102m-4 7 4-7 4 7" />
      </g>
    </>
  );
});

export function AnglePreview({ t }: Sample) {
  const angle = 40 + t * 35;
  return (
    <svg viewBox="-130 -134 264 252" fill="none" aria-hidden="true" className="feature-dial">
      <Dial />
      <path d={arc(radius, 2 * angle) + 'L0 0Z'} fill="var(--second)" />
      <path d={arc(radius, angle) + 'L0 0Z'} fill="currentColor" />
      <path d={arc(24, angle) + arc(37, 2 * angle)} stroke={paper} strokeWidth="1.8" />
      <path d={`M0 0H${radius}`} stroke={paper} strokeWidth="2" />
      {[1, 2].map((factor) => {
        const theta = angle * factor;
        const p = polar(theta, radius);
        const label = polar(theta, radius + 22);
        const color = factor === 1 ? 'currentColor' : 'var(--second)';
        return (
          <g key={factor} fill={color} stroke={paper} strokeWidth="2.5">
            {p.x < 0 && <path d={`M${p.x} 0V${p.y}`} strokeWidth="4" />}
            <path
              d={`M${p.x} 0V${p.y}`}
              stroke={p.x < 0 ? color : paper}
              strokeDasharray="4 4"
              strokeWidth="1.6"
              opacity=".75"
            />
            <path d={`M0 0L${p.x} ${p.y}`} />
            <circle cx={p.x} cy={p.y} r="6.7" />
            <circle cx={p.x} r="3.6" strokeWidth="1.5" />
            <text x={label.x} y={label.y + 7} className="feature-notation feature-label">
              {factor === 2 && <tspan>2</tspan>}α
            </text>
          </g>
        );
      })}
      <circle r="4.8" fill={ink} stroke={paper} strokeWidth="2" />
    </svg>
  );
}

// Reuse the same curve for the boundary, the contours and the moving point.
const boundA = 38;
const boundB = 231;
const stripWidth = 22;
const curveY = (x: number) => -92 - 67 * Math.cos(((x - 114) * Math.PI) / 130);
const curve = segmentPath(0, 355, (x) => x, curveY);
const interval = segmentPath(boundA, boundB, (x) => x, curveY);
// Scale the coordinates instead of the stroke so the lines stay legible on phones.
const contours = Array.from({ length: 14 }, (_, i) =>
  segmentPath(
    boundA,
    boundB,
    (x) => x,
    (x) => (curveY(x) * (i + 1)) / 15,
    60,
  ),
).join('');

export function IntegralPreview({ t }: Sample) {
  const id = useId();
  const x = boundA + stripWidth / 2 + t * (boundB - boundA - stripWidth);
  return (
    <svg viewBox="0 -200 290 252" fill="none" aria-hidden="true" className="feature-area">
      <defs>
        <clipPath id={id}>
          <path d={interval + `V0H${boundA}Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect
          x={boundA}
          y="-170"
          width={boundB - boundA}
          height="170"
          fill="currentColor"
          opacity=".12"
        />
        <path d={contours} stroke="currentColor" strokeWidth="1.65" strokeOpacity=".88" />
        <rect
          x={x - stripWidth / 2}
          y="-170"
          width={stripWidth}
          height="170"
          fill="var(--second)"
        />
      </g>
      <path d="M4 0H266m-7-4 7 4-7 4" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
      {[boundA, boundB].map((v, i) => (
        <g key={v}>
          <path d={`M${v} 0V${curveY(v)}`} stroke="currentColor" strokeWidth="2" />
          <circle cx={v} r="4.5" fill={ink} stroke={paper} strokeWidth="1.5" />
          <text x={v} y="27" className="feature-notation feature-label" fill={ink}>
            {i ? 'b' : 'a'}
          </text>
        </g>
      ))}
      <path
        d={curve}
        stroke={ink}
        strokeLinecap="round"
        strokeWidth="3.2"
        pathLength="1"
        className="feature-trace"
      />
      <circle cx={x} cy={curveY(x)} r="6.7" fill="var(--second)" stroke={paper} strokeWidth="2.5" />
      <text x="225" y="-123" fill="currentColor" className="feature-notation feature-label">
        f<tspan>(</tspan>x<tspan>)</tspan>
      </text>
    </svg>
  );
}

// Both motion under constant gravity and an ordinary quadratic use a parabolic arc.
function Parabola({ t, flight = false }: Sample & { flight?: boolean }) {
  const x = 30 + 230 * t,
    y = 198 - 600 * t * (1 - t);
  const points = Array.from({ length: 13 }, (_, i) => i / 12);
  return (
    <svg viewBox="0 0 290 252" fill="none" aria-hidden="true">
      <g transform={flight ? undefined : 'translate(0 252) scale(1 -1)'} stroke="currentColor">
        <path d={flight ? 'M15 198H275 M30 24V212' : 'M15 108H275 M145 35V228'} opacity=".66" />
        <path d="M30 198Q145 -102 260 198" strokeDasharray="3 5" strokeWidth="2" />
        <path
          d="M30 198Q145 -102 260 198V198H30Z"
          fill="currentColor"
          opacity=".075"
          stroke="none"
        />
        <path
          d="M30 198Q145 -102 260 198"
          pathLength="1"
          strokeWidth="3"
          className="feature-trace"
        />
        <path d={`M${x} ${flight ? 198 : 108}V${y}H${flight ? 30 : 145}`} strokeDasharray="4 3" />
        {points.map((u) => (
          <circle
            key={u}
            cx={30 + 230 * u}
            cy={198 - 600 * u * (1 - u)}
            r={flight ? 3.5 : 1.8}
            fill="currentColor"
          />
        ))}
        <circle cx={x} cy={y} r="12" fill="currentColor" opacity=".26" />
        <circle cx={x} cy={y} r="5" fill={ink} strokeWidth="2.5" />
        {flight && (
          <path d="M30 198l33-86m-9 5 9-5 4 10" strokeWidth="2.5" strokeLinejoin="round" />
        )}
      </g>
      <g className="feature-notation feature-label" fill="currentColor">
        {flight ? (
          <>
            <text x="23" y="95">
              v₀
            </text>
            <text x="130" y="225">
              L
            </text>
          </>
        ) : (
          <>
            <text x="53" y="166">
              x₁
            </text>
            <text x="226" y="166">
              x₂
            </text>
          </>
        )}
      </g>
    </svg>
  );
}
export function ProjectilePreview({ t }: Sample) {
  return <Parabola t={t} flight />;
}
export function QuadraticPreview({ t }: Sample) {
  return <Parabola t={t} />;
}

export function SquarePreview({ t }: Sample) {
  const a = 65 + 79 * t,
    b = 176 - a;
  return (
    <svg viewBox="0 0 290 252" fill="none" aria-hidden="true">
      <g transform="translate(56 33) rotate(-6 88 88)" className="feature-dial">
        <g stroke="currentColor" fill="currentColor" strokeWidth="1.6">
          <rect width={a} height={a} fillOpacity=".24" />
          <rect x={a} y={a} width={b} height={b} fillOpacity=".52" />
          <rect y={a} width={a} height={b} fillOpacity=".07" />
          <rect x={a} width={b} height={a} fillOpacity=".07" />
        </g>
        <path
          d="M0 0H176V176H0Z"
          stroke="currentColor"
          strokeWidth="2.2"
          className="feature-trace"
          pathLength="1"
        />
        <g textAnchor="middle" fontSize="24" fontFamily="KaTeX_Math,serif" fill={ink}>
          <text x={a / 2} y={a / 2 + 7}>
            a²
          </text>
          <text x={a + b / 2} y={a + b / 2 + 7}>
            b²
          </text>
          <text x={a / 2} y={a + b / 2 + 7}>
            ab
          </text>
          <text x={a + b / 2} y={a / 2 + 7}>
            ab
          </text>
        </g>
        <circle cx={a} cy={a} r="5" fill={ink} />
      </g>
    </svg>
  );
}

export function VectorPreview({ t }: Sample) {
  const angle = 132 - 156 * t,
    p = polar(angle, radius);
  return (
    <svg viewBox="-145 -126 290 252" fill="none" aria-hidden="true" className="feature-dial">
      <Dial />
      <path
        d={`M0 0H${p.x}V${p.y}Z`}
        fill="currentColor"
        fillOpacity=".11"
        stroke="currentColor"
        strokeDasharray="4 4"
      />
      <g transform={`rotate(${-angle})`} stroke="currentColor" strokeWidth="3">
        <path
          d="M0 0H92L80 -6M92 0 80 6"
          className="feature-trace"
          pathLength="1"
          strokeLinejoin="round"
        />
      </g>
      <circle cx={p.x} cy={p.y} r="11" opacity=".22" fill="currentColor" />
      <circle cx={p.x} cy={p.y} r="4.5" fill={ink} />
      <circle r="3" fill="currentColor" />
    </svg>
  );
}

export function WavePreview({ t }: Sample) {
  const samples = Array.from({ length: 81 }, (_, i) => i / 80);
  const wavePath = (shift: number) =>
    samples
      .map((u, i) => {
        const height = Math.sin((u * 1.55 - t * 0.65 + shift * 0.018) * Math.PI * 2) * 51;
        return (
          (i ? 'L' : 'M') +
          (18 + 208 * u + shift * 2.35).toFixed(1) +
          ' ' +
          (149 + height - u * 16 - shift * 2.6).toFixed(1)
        );
      })
      .join('');
  return (
    <svg viewBox="0 0 290 252" fill="none" aria-hidden="true">
      <path d="M10 150l227-17M18 226V37M18 150l68-77" stroke="currentColor" opacity=".45" />
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          d={wavePath(i)}
          stroke="currentColor"
          opacity={1 - i * 0.038}
          strokeWidth={i ? 1.35 : 2.7}
          pathLength="1"
          className="feature-trace"
          style={{ animationDelay: i * 20 + 'ms' }}
        />
      ))}
      <path d="M52 40H186m-6-5 6 5-6 5M58 35l-6 5 6 5" stroke="currentColor" />
      <text className="feature-notation feature-label" x="115" y="32" fill="currentColor">
        λ
      </text>
    </svg>
  );
}

export function OpticsPreview({ t }: Sample) {
  const theta = 0.38 + t * 0.8;
  const beta = Math.asin(Math.sin(theta) / 1.5);
  const x = 104 * Math.sin(theta),
    y = -104 * Math.cos(theta);
  return (
    <svg viewBox="-145 -126 290 252" fill="none" aria-hidden="true">
      <path d="M-121 0A121 121 0 0 0 121 0Z" fill="currentColor" opacity=".1" />
      <g stroke="currentColor">
        <path d="M-135 0H135 M0-118V118" strokeDasharray="4 5" opacity=".6" />
        <circle r="104" strokeDasharray="2 5" opacity=".64" />
        <path
          d={`M${-x} ${y} L0 0 L${104 * Math.sin(beta)} ${104 * Math.cos(beta)}`}
          pathLength="1"
          strokeWidth="3"
          className="feature-trace"
        />
        <path d={`M0 0 L${x} ${y}`} strokeWidth="2" opacity=".68" />
      </g>
      <circle r="5" fill={ink} />
      <circle cx={-x} cy={y} r="5" fill={ink} />
      <g fill="currentColor" className="feature-notation feature-label">
        <text x="-118" y="-12">
          n₁
        </text>
        <text x="-118" y="25">
          n₂
        </text>
      </g>
    </svg>
  );
}
