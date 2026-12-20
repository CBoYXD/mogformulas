import type {
  BattleFormat,
  BattleTeamId,
  ClientFrame,
  DuelTopic,
  RoomSettings,
} from '../../../types/battle';
import type { ModeDifficulty, WorldMode } from '../../../types/curriculum';

export interface BattleActions {
  queueJoin: (
    format: BattleFormat,
    mode?: WorldMode,
    topic?: DuelTopic,
    difficulty?: ModeDifficulty,
  ) => void;
  queueLeave: () => void;
  createRoom: (
    format: BattleFormat,
    mode?: WorldMode,
    topic?: DuelTopic,
    difficulty?: ModeDifficulty,
    settings?: RoomSettings,
  ) => void;
  playGhost: (recordingId: string) => void;
  joinRoom: (roomCode: string) => void;
  switchTeam: (team: BattleTeamId) => void;
  setReady: (ready: boolean) => void;
  leaveRoom: () => void;
  requestHint: (roundId: string) => void;
  submitAnswer: (roundId: string, choiceId: string) => void;
  collectLoot: (waveId: string, dropId: string) => void;
  retrySettlement: () => void;
}

/** The server owns matchmaking, elapsed time, scores and answer keys. */
export function battleActions(send: (frame: ClientFrame) => void): BattleActions {
  return {
    queueJoin: (format, mode, topic, difficulty) =>
      send({ type: 'queue_join', format, mode, topic, difficulty }),
    queueLeave: () => send({ type: 'queue_leave' }),
    createRoom: (format, mode, topic, difficulty, settings) =>
      send({ type: 'create_room', format, mode, topic, difficulty, settings }),
    playGhost: (recordingId) => send({ type: 'play_ghost', recordingId }),
    joinRoom: (roomCode) => send({ type: 'join_room', roomCode }),
    switchTeam: (team) => send({ type: 'switch_team', team }),
    setReady: (ready) => send({ type: 'set_ready', ready }),
    leaveRoom: () => send({ type: 'leave_room' }),
    requestHint: (roundId) => send({ type: 'use_hint', roundId }),
    submitAnswer: (roundId, choiceId) => send({ type: 'submit_answer', roundId, choiceId }),
    collectLoot: (waveId, dropId) => send({ type: 'collect_loot', waveId, dropId }),
    retrySettlement: () => send({ type: 'retry_settlement' }),
  };
}
