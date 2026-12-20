// Wire types for the online battle socket (`/ws/team`). Mirrors api/src/schemas/team.py and api/src/api/team_protocol.py.
// The server is authoritative: the client renders these views and sends intents, never scores or answer keys.

import type { ModeDifficulty, WorldMode } from './curriculum';

export type DuelPage = 'play' | 'online' | 'unranked' | 'history' | 'friend';
export type RoomSettings =
  | { kind: 'custom'; seconds: number; rounds: number; formulaIds: string[] }
  | { kind: 'weakness'; seconds: number; rounds: number; friendId: string };
export interface MatchSettings {
  kind: 'custom' | 'weakness' | 'bot';
  seconds: number;
  rounds: number;
  formulaIds: string[];
  ranked: false;
}

export type BattleFormat = 'blitz' | 'duel' | 'battle';
export type DuelTopic =
  | 'all'
  | 'math'
  | 'physics'
  | 'formulas'
  | 'trigonometry'
  | 'integrals'
  | 'algebra'
  | 'geometry'
  | 'mechanics'
  | 'thermo_electro';
export type BattleTeamId = 'alpha' | 'omega';
export type BattleStatus = 'waiting' | 'playing' | 'settling' | 'failed' | 'finished' | 'cancelled';
export type BattleOrigin = 'queue' | 'friend';
export type BattleCancelReason =
  'player_left' | 'not_ready' | 'expired' | 'disconnected' | 'settle_expired' | 'lost';

export interface BattleSeat {
  seatIndex: number;
  callsign: string;
  teamId: BattleTeamId;
  tierKey: string;
  tierName: string;
  ratingPoints: number;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  isYou: boolean;
  score: number;
  streak?: number;
  answered?: number;
}

export interface BattleTeam {
  id: BattleTeamId;
  name: string;
  colorHex: string;
  bgClass: string;
  score: number;
  seatCount: number;
}

export interface BattleChoice {
  id: string;
  label: string;
}

export interface BattleSeatAnswer {
  seatIndex: number;
  answered: boolean;
  /** Present only after the round has closed. */
  correct: boolean | null;
  points: number | null;
  elapsedMs?: number | null;
}

export interface BattleRound {
  index: number;
  total: number;
  id: string;
  stem: string;
  choices: BattleChoice[];
  /** Milliseconds left when the frame was built; the client counts down from its own receive time. */
  deadlineInMs: number;
  revealed: boolean;
  /** Present only after the round has closed. */
  correctChoiceId: string | null;
  myChoiceId: string | null;
  excludedChoiceId?: string | null;
  seatAnswers: BattleSeatAnswer[];
}

export interface BattleResultSeat {
  seatIndex: number;
  teamId: BattleTeamId;
  score: number;
  ratingDelta: number;
  ratingAfter: number;
}

export interface BattleResult {
  /** Null for a draw. */
  winnerTeamId: BattleTeamId | null;
  seats: BattleResultSeat[];
}

/** Independent 60-second blitz timeline for the local viewer. */
export interface BattleBlitz {
  deadlineInMs: number;
  answered: number;
  correct: number;
  last: {
    correct: boolean;
    given: string;
    expected: string;
    ageMs: number;
  } | null;
}

export interface BattleView {
  roomCode: string;
  seed: number;
  format: BattleFormat | null;
  mode?: WorldMode | null;
  topic?: DuelTopic | null;
  difficulty?: ModeDifficulty | null;
  settings?: MatchSettings | null;
  eloMultiplier?: number;
  origin: BattleOrigin | null;
  status: BattleStatus;
  cancelReason: BattleCancelReason | null;
  seats: BattleSeat[];
  teams: BattleTeam[];
  round: BattleRound | null;
  blitz?: BattleBlitz | null;
  result: BattleResult | null;
  /** Only this player's answers, after the final score has been settled. */
  reviews?: {
    stem: string;
    given: string | null;
    expected: string;
    elapsedMs: number;
    formulaId?: string | null;
  }[];
  /** Waiting-room or failed-settlement window left, in ms. */
  deadlineInMs: number | null;
  settleRetryable: boolean;
  youSeatIndex: number | null;
  serverNow: number;
}

export interface BattleQueue {
  format: BattleFormat;
  mode?: WorldMode;
  topic?: DuelTopic;
  difficulty?: ModeDifficulty;
  eloMultiplier?: number;
  expiresInMs: number;
  serverNow: number;
}

export type ServerFrame =
  | { type: 'welcome'; callsign: string }
  | { type: 'battle'; battle: BattleView | null }
  | { type: 'queue'; queue: BattleQueue | null; reason?: 'expired' }
  | { type: 'error'; code: string; message: string };

export type ClientFrame =
  | { type: 'hello'; expectedUid?: string }
  | {
      type: 'queue_join';
      format: BattleFormat;
      mode?: WorldMode;
      topic?: DuelTopic;
      difficulty?: ModeDifficulty;
    }
  | { type: 'queue_leave' }
  | {
      type: 'create_room';
      settings?: RoomSettings;
      format: BattleFormat;
      mode?: WorldMode;
      topic?: DuelTopic;
      difficulty?: ModeDifficulty;
    }
  | { type: 'join_room'; roomCode: string }
  | { type: 'switch_team'; team: BattleTeamId }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'leave_room' }
  | { type: 'use_hint'; roundId: string }
  | { type: 'submit_answer'; roundId: string; choiceId: string }
  | { type: 'resume'; roomCode: string; seed: number }
  | { type: 'retry_settlement' };

export type ConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';
