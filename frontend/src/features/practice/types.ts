export const PRACTICE_MODES = [
  'missing',
  'truth',
  'pairs',
  'builder',
  'reverse',
  'twins',
  'marathon',
] as const;

export type PracticeMode = (typeof PRACTICE_MODES)[number];

export function isPracticeMode(value?: string | null): value is PracticeMode {
  return PRACTICE_MODES.some((mode) => mode === value);
}
