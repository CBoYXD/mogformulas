export type League = 'bronze' | 'silver' | 'gold' | 'diamond' | 'grandmaster';
export interface Standing {
  place: number;
  callsign: string;
  league: League;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  matches: number;
  isYou: boolean;
}
export interface Season {
  id: string;
  startsAt: string;
  endsAt: string;
  previousId: string;
  nextId: string | null;
  board: Standing[];
  me: Standing | null;
}
export interface Peer {
  uid: string;
  callsign: string;
  rating: number;
}
export interface FriendList {
  incoming: Peer[];
  outgoing: Peer[];
  friends: Peer[];
  weakFormulaIds: string[];
}
export interface Recording {
  id: string;
  playedAt: string;
  topic: string;
  rounds: number;
  seconds: number;
  score: number;
  shared: boolean;
}
export interface RivalStats {
  wins: number;
  streak: number;
  bestStreak: number;
}
export interface Encounter {
  playedAt: string;
  mode: string | null;
  format: string;
  topic: string | null;
  myScore: number;
  theirScore: number;
  delta: number;
}
export interface Accuracy {
  correct: number;
  answered: number;
}
export interface TopicComparison {
  topic: string;
  mine: Accuracy;
  theirs: Accuracy;
}
export interface Comparison {
  friend: Peer;
  me: RivalStats;
  them: RivalStats;
  draws: number;
  history: Encounter[];
  topics: TopicComparison[];
  commonFormulaIds: string[];
  recordings: Recording[];
}
export interface FormulaOption {
  formulaId: string;
  stem: string;
  level: number;
}
export interface RoomCatalog {
  formulas: FormulaOption[];
  minSeconds: number;
  maxSeconds: number;
  maxRounds: number;
}
