import { useEffect, useState } from 'react';
import type { BattleFormat } from '../../../types/battle';
import { useMotion } from '../../../hooks/useMotion';

type Vertex = [number, number, number];

function mesh(vertices: Vertex[], edge: number) {
  const faces: number[][] = [];
  function adjacent(a: number, b: number) {
    const [x, y, z] = vertices[a];
    const [u, v, w] = vertices[b];
    return Math.abs(Math.hypot(x - u, y - v, z - w) - edge) < 0.001;
  }
  vertices.forEach((_, i) => {
    for (let j = 0; j < i; j++) {
      if (!adjacent(i, j)) continue;
      for (let k = 0; k < j; k++) if (adjacent(j, k) && adjacent(k, i)) faces.push([i, j, k]);
    }
  });
  const radius = Math.hypot(...vertices[0]);
  return { vertices, faces, radius };
}

const phi = (1 + Math.sqrt(5)) / 2;
const solids = {
  blitz: mesh(
    [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
      [-1, 0, 0],
      [0, 0, -1],
    ],
    Math.SQRT2,
  ),
  duel: mesh(
    [
      [0, 1, phi],
      [0, -1, phi],
      [0, 1, -phi],
      [0, -1, -phi],
      [1, phi, 0],
      [-1, phi, 0],
      [1, -phi, 0],
      [-1, -phi, 0],
      [phi, 0, 1],
      [phi, 0, -1],
      [-phi, 0, 1],
      [-phi, 0, -1],
    ],
    2,
  ),
  battle: mesh(
    [
      [1, 1, 1],
      [1, -1, -1],
      [-1, -1, 1],
      [-1, 1, -1],
    ],
    Math.sqrt(8),
  ),
};

function Crystal({ format, angle }: { format: BattleFormat; angle: number }) {
  const { vertices, faces, radius } = solids[format];
  // Orthographic camera. Rotate on two axes and paint the far faces first.
  const s = Math.sin(angle),
    c = Math.cos(angle);
  const tilt = 0.4 + angle * 0.26;
  const a = Math.sin(tilt),
    b = Math.cos(tilt);
  const points = vertices.map(([x, y, z]) => {
    const depth = z * c - x * s;
    return {
      x: ((x * c + z * s) / radius) * 65,
      y: ((y * b - depth * a) / radius) * 65,
      z: (depth * b + y * a) / radius,
    };
  });
  const triangles = faces
    .map((face) => {
      const corners = face.map((i) => points[i]);
      const depth = corners.reduce((total, p) => total + p.z, 0) / 3;
      const light = corners.reduce((total, p) => total + (p.x - p.y) / 130, 0) / 3;
      return { corners, depth, light, face };
    })
    .sort((l, r) => l.depth - r.depth);

  return (
    <g>
      <g opacity=".38" fill="none" stroke="currentColor" strokeWidth=".9">
        <circle r="77" strokeDasharray="1 6" />
        <ellipse rx="111" ry="31" transform="rotate(-25)" />
        <ellipse rx="129" ry="43" transform="rotate(-25)" opacity=".6" />
      </g>
      <g className="cp-gem">
        {triangles.map(({ corners, depth, light, face }) => (
          <polygon
            key={face.join('-')}
            points={corners.map((p) => p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ')}
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
            strokeOpacity={depth < 0 ? 0.22 : 0.94}
            fill="currentColor"
            fillOpacity={depth < 0 ? 0.06 : Math.max(0.04, 0.18 + depth * 0.16 + light * 0.55)}
          />
        ))}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={p.z > 0 ? 2.4 : 1.4}
            fill="#fff"
            opacity={p.z > 0 ? 0.95 : 0.6}
          />
        ))}
      </g>
      <g transform="rotate(-25)" fill="currentColor">
        <circle r="3.5" cx="-111" />
        <circle r="2" cx="129" />
      </g>
    </g>
  );
}

export function DuelArt({ format }: { format: BattleFormat }) {
  const motion = useMotion();
  const [turn, setTurn] = useState(1);
  useEffect(() => {
    if (!motion) return;
    const start = performance.now();
    let frame = 0;
    function rotate(now: number) {
      const remaining = Math.min(1, Math.max(0, 1 - (now - start) / 1600));
      setTurn(remaining ** 3);
      if (remaining > 0) frame = requestAnimationFrame(rotate);
    }
    frame = requestAnimationFrame(rotate);
    return () => cancelAnimationFrame(frame);
  }, [motion]);
  const shift = motion ? turn : 0;
  return (
    <div aria-hidden="true" className="cp-faceoff">
      <svg viewBox="0 0 600 190" fill="none">
        <path d="M325 0 275 190" stroke="white" opacity=".11" />
        <path d="M244 95h13m86 0h13" stroke="white" strokeWidth="1.5" opacity=".4" />
        <g transform="translate(145 95)" color="#ffc45f">
          <Crystal format={format} angle={0.44 + shift * 1.85} />
        </g>
        <g transform="translate(455 95) scale(-1 1)" color="#98bcff">
          <Crystal format={format} angle={0.72 + shift * 1.85} />
        </g>
        <text
          x="300"
          y="106"
          textAnchor="middle"
          fontSize="34"
          fontStyle="italic"
          fontWeight="900"
          letterSpacing="-2"
          fill="#fff"
        >
          VS
        </text>
      </svg>
    </div>
  );
}
