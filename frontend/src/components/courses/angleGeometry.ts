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
