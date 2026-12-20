export interface MinuteState {
  day: string;
  remainingMs: number;
  score: number;
  answered: number;
  prompt: { text: string; choices: string[] } | null;
  reviews: { text: string; given: string; expected: string; formulaId?: string | null }[];
}
export interface MinuteBoard {
  day: string;
  entries: { uid: string; callsign: string; score: number; answered: number }[];
}
