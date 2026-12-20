export function nucleiRemaining(initial: number, halfLives: number) {
  const fraction = 2 ** -halfLives;
  return { count: initial * fraction, percent: fraction * 100 };
}
