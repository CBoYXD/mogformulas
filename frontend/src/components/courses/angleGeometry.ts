export const rad = (degrees: number) => (degrees * Math.PI) / 180;

// SVG's y-axis points down. Positive angles should still turn counterclockwise.
export function polar(angle: number, radius: number) {
  return { x: radius * Math.cos(rad(angle)), y: -radius * Math.sin(rad(angle)) };
}

/** Counterclockwise arc between two bearings in the same turn. */
export function arc(radius: number, end: number, start = 0) {
  const a = polar(start, radius);
  const b = polar(end, radius);
  return `M${a.x} ${a.y}A${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 0 ${b.x} ${b.y}`;
}

export function radianLabel(angle: number) {
  if (!angle) return '0';
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const unit = gcd(Math.abs(angle), 180);
  const n = angle / unit,
    d = 180 / unit;
  return (n === 1 ? '' : n === -1 ? '−' : String(n)) + 'π' + (d === 1 ? '' : '/' + d);
}
