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
export interface DuelHistoryItem {
  id: string;
  playedAt: string;
  format: string;
  topic: string | null;
  opponentName: string;
  opponentRating: number | null;
  myScore: number;
  theirScore: number;
  delta: number | null;
  outcome: 'win' | 'loss' | 'draw';
  answered: number;
  mistakes: number;
  hasDetail: boolean;
}
export interface DuelHistoryList {
  matches: DuelHistoryItem[];
}
export interface DuelHistoryRound {
  index: number;
  stem: string;
  expected: string;
  formulaId?: string | null;
  myChoice: string | null;
  myCorrect: boolean;
  myElapsedMs: number | null;
  theirChoice: string | null;
  theirCorrect: boolean | null;
  theirElapsedMs: number | null;
}
export interface DuelHistoryDetail {
  id: string;
  playedAt: string;
  format: string;
  topic: string | null;
  opponentName: string;
  myScore: number;
  theirScore: number;
  delta: number | null;
  outcome: 'win' | 'loss' | 'draw';
  rounds: DuelHistoryRound[];
}
