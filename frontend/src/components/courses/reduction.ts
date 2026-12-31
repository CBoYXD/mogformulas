export const functions = ['sin', 'cos', 'tg', 'ctg'] as const;
export type Trig = (typeof functions)[number];
const pair: Record<Trig, Trig> = { sin: 'cos', cos: 'sin', tg: 'ctg', ctg: 'tg' };

// α must be acute so every function of α is positive.
export function reduceAngle(fn: Trig, base: number, offset: number) {
  const degrees = base + offset;
  const angle = ((degrees % 360) + 360) % 360;
  const quadrant = Math.floor(angle / 90);
  const right = quadrant === 0 || quadrant === 3;
  const above = quadrant < 2;
  const positive = fn === 'sin' ? above : fn === 'cos' ? right : right === above;
  const swap = base % 180 !== 0;
  const name = swap ? pair[fn] : fn;
  const reason =
    fn === 'sin'
      ? above
        ? 'точка вище осі x, тому y > 0'
        : 'точка нижче осі x, тому y < 0'
      : fn === 'cos'
        ? right
          ? 'точка праворуч від осі y, тому x > 0'
          : 'точка ліворуч від осі y, тому x < 0'
        : (fn === 'tg' ? 'y/x' : 'x/y') +
          (positive
            ? ' додатне, бо знаки координат однакові'
            : ' від’ємне, бо знаки координат різні');
  return {
    angle,
    degrees,
    quadrant: ['I', 'II', 'III', 'IV'][quadrant],
    positive,
    swap,
    name,
    reason,
  };
}
