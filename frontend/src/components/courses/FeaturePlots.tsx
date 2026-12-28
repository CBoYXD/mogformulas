import { memo, useId } from 'react';

function polar(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: radius * Math.cos(radians), y: -radius * Math.sin(radians) };
}

const ticks = Array.from({ length: 120 }, (_, i) => {
  const start = polar(i * 3, 89);
  const end = polar(i * 3, i % 5 ? 91 : 95);
  return (
    'M' +
    start.x.toFixed(2) +
    ' ' +
    start.y.toFixed(2) +
    'L' +
    end.x.toFixed(2) +
    ' ' +
    end.y.toFixed(2)
  );
}).join('');

const Dial = memo(function Dial() {
  return (
    <>
      <g stroke="currentColor" strokeWidth=".8" opacity=".58">
        <circle r="109" strokeDasharray="2 5" />
        <circle r="66" strokeDasharray="2 4" />
        <path d="M-139 0H131m-5 -3 5 3-5 3M0 117V-115m-3 5 3-5 3 5" />
        <path d={ticks} />
        <path d="M-85.5 -4V4 M85.5 -4V4 M-4 85.5H4 M-4 -85.5H4" />
      </g>
      <circle r="85.5" stroke="currentColor" strokeWidth="1.3" opacity=".84" />
      <g className="feature-notation" fill="currentColor" opacity=".85">
        <text x="124" y="-9">
          x
        </text>

        <text x="-16" y="17">
          0
        </text>
      </g>
    </>
  );
});

function DoubleAngle({ angle }: { angle: number }) {
  const id = useId();
  const arc = (r: number, sweep: number) => {
    const { x, y } = polar(sweep, r);
    return 'M' + r + ' 0A' + r + ' ' + r + ' 0 0 0 ' + x + ' ' + y;
  };
  return (
    <svg viewBox="-145 -126 290 252" fill="none" aria-hidden="true" className="feature-dial">
      <defs>
        <radialGradient id={id + '-fill'}>
          <stop stopColor="#ffb232" stopOpacity=".04" />
          <stop offset=".72" stopColor="#ff7e12" stopOpacity=".13" />
          <stop offset="1" stopColor="#ff8f1f" stopOpacity=".53" />
        </radialGradient>
        <radialGradient id={id + '-star'}>
          <stop stopColor="#ffdc6a" />
          <stop offset=".24" stopColor="#ffc563" stopOpacity=".84" />
          <stop offset="1" stopColor="#f6941a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + '-tail'} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#ff8d21" stopOpacity=".05" />
          <stop offset="1" stopColor="#ffb328" stopOpacity=".6" />
        </linearGradient>
      </defs>
      <Dial />
      {Math.abs(angle * 2 - 90) > 13 && (
        <text x="8" y="-107" className="feature-notation" fill="currentColor">
          y
        </text>
      )}
      <path d={arc(85.5, angle * 2) + 'L0 0Z'} fill={'url(#' + id + '-fill)'} />
      <path d={arc(85.5, angle) + 'L0 0Z'} fill={'url(#' + id + '-tail)'} />
      <path
        d={arc(85.5, angle * 2)}
        stroke="#ffb440"
        pathLength="1"
        className="feature-glow feature-trace"
        strokeWidth="2.4"
      />
      {[1, 2].map((factor) => {
        const theta = angle * factor;
        const p = polar(theta, 85.5);
        const label = polar(theta, 106);
        const color = factor === 1 ? '#ffe696' : '#ff934b';
        return (
          <g key={factor}>
            <path
              d={'M' + p.x + ' 0 V' + p.y + ' H0'}
              stroke={color}
              strokeDasharray="3.5 4"
              opacity=".74"
            />
            <path d={'M0 0 L' + p.x + ' ' + p.y} stroke={color} strokeWidth="1.8" />
            <path d={arc(factor === 1 ? 25 : 41, theta)} stroke={color} strokeWidth="1.6" />
            <circle cx={p.x} cy={p.y} r="16" fill={'url(#' + id + '-star)'} />
            <circle cx={p.x} cy={p.y} r="5.6" fill={color} stroke="#fff7c0" strokeWidth="1.5" />
            <circle cx={p.x} cy="0" r="3" fill={color} />
            <text
              x={label.x}
              y={label.y + 6}
              fill="currentColor"
              textAnchor="middle"
              className="feature-notation feature-label"
            >
              {factor === 1 ? 'α' : '2α'}
            </text>
          </g>
        );
      })}
      <circle r="3.5" fill="currentColor" />
    </svg>
  );
}

// An oblique projection of midpoint rectangles under a single smooth curve.
const count = 14;
const dx = 16;
const curve = (x: number) => 27 + 123 * Math.exp(-(((x - 132) / 68) ** 2));
const trace = Array.from({ length: 125 }, (_, i) => {
  const x = i * 2 - 12;
  return (i ? 'L' : 'M') + x + ' ' + (-curve(x)).toFixed(1);
}).join('');
const slices = Array.from({ length: count }, (_, i) => ({
  x: i * dx,
  y: -curve((i + 0.5) * dx),
  tone: 0.22 + 0.48 * Math.sin(((0.5 + i) * Math.PI) / count),
}));
function AreaPlot({ sample }: { sample: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 290 252" fill="none" aria-hidden="true" className="feature-sum">
      <defs>
        <linearGradient id={id + '-face'} x1="0" y1="1" x2=".2" y2="0">
          <stop stopColor="#0287a5" stopOpacity=".15" />
          <stop offset=".58" stopColor="#0cadc9" stopOpacity=".5" />
          <stop offset="1" stopColor="#5bf9ce" />
        </linearGradient>
        <linearGradient id={id + '-side'} x1="0" y1="1" x2="0" y2="0">
          <stop stopColor="#013048" />
          <stop offset="1" stopColor="#16b6ad" />
        </linearGradient>
      </defs>
      <g transform="translate(30 218) skewY(-7)">
        <g stroke="currentColor" opacity=".35" strokeWidth=".8">
          <path d="M-26 0H254m-5 -3 5 3-5 3M0 18V-191m-3 5 3-5 3 5 M0 0l-16 14 M0 0l36 -32" />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={'M' + (i + 1) * 32 + ' 4v-8 M0 ' + -(i + 1) * 23 + 'H244'}
              strokeDasharray="3 5"
            />
          ))}
        </g>
        <g className="feature-notation" fill="currentColor">
          <text x="246" y="16">
            x
          </text>
          <text x="-17" y="-177">
            y
          </text>
          <text x="169" y="-173" className="feature-label">
            f(x)
          </text>
        </g>
        <path
          d={trace}
          transform="translate(18 -14)"
          stroke="currentColor"
          strokeDasharray="3 5"
          opacity=".65"
        />
        {slices.map(({ x, y, tone }, i) => (
          <g key={i} transform={'translate(' + x + ' 0)'}>
            <g className="feature-slice" style={{ animationDelay: i * 42 + 'ms' }}>
              <path
                d={'M0 0l17 -14v' + y + 'l-17 14Z'}
                fill={'url(#' + id + '-side)'}
                stroke="#36c7bd"
                strokeWidth=".6"
              />
              <path
                d={'M0 ' + y + 'h15l17 -14h-15Z'}
                fill="#71ffdf"
                fillOpacity={tone + 0.12}
                stroke="#9cffe4"
                strokeWidth=".85"
              />
              <path
                d={'M0 0v' + y + 'h15V0Z'}
                fill={'url(#' + id + '-face)'}
                fillOpacity={tone}
                stroke="#43e7db"
                strokeWidth=".9"
              />
              <path
                d={'M0 0v' + y + 'h15V0Z'}
                fill="#6cffe6"
                className="feature-scan"
                opacity={sample === i ? 0.35 : 0}
              />
            </g>
          </g>
        ))}
        <path
          d={trace}
          pathLength="1"
          className="feature-glow feature-trace"
          stroke="#a4ffea"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle
          cx={(sample + 0.5) * dx}
          cy={slices[sample].y}
          r="4.5"
          fill="#b6ffed"
          className="feature-glow"
          stroke="#fff"
          strokeWidth="1.6"
        />
      </g>
    </svg>
  );
}

type Sample = { t: number };

export function AnglePreview({ t }: Sample) {
  return <DoubleAngle angle={32 + t * 44} />;
}
export function IntegralPreview({ t }: Sample) {
  return <AreaPlot sample={Math.round(t * (count - 1))} />;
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
          className="feature-glow feature-trace"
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
        <circle cx={x} cy={y} r="5" fill="white" strokeWidth="2.5" className="feature-glow" />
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
          className="feature-glow feature-trace"
          pathLength="1"
        />
        <g textAnchor="middle" fontSize="24" fontFamily="KaTeX_Math,serif" fill="white">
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
        <circle cx={a} cy={a} r="5" fill="white" className="feature-glow" />
      </g>
    </svg>
  );
}

export function VectorPreview({ t }: Sample) {
  const angle = 132 - 156 * t,
    p = polar(angle, 85.5);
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
          d="M0 0H85.5L74 -6M85.5 0 74 6"
          className="feature-glow feature-trace"
          pathLength="1"
          strokeLinejoin="round"
        />
      </g>
      <circle cx={p.x} cy={p.y} r="11" opacity=".22" fill="currentColor" />
      <circle cx={p.x} cy={p.y} r="4.5" fill="white" />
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
          className={i ? 'feature-trace' : 'feature-glow feature-trace'}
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
          className="feature-glow feature-trace"
        />
        <path d={`M0 0 L${x} ${y}`} strokeWidth="2" opacity=".68" />
      </g>
      <circle r="5" fill="white" className="feature-glow" />
      <circle cx={-x} cy={y} r="5" fill="white" className="feature-glow" />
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
