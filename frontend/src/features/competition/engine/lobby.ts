import type {
  BattleView,
  BattleQueue,
  ClientFrame,
  ConnectionState,
  ServerFrame,
} from '../../../types/battle';

export type QueueNotice = 'expired' | 'interrupted';
export interface Lobby {
  battle: BattleView | null;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  connection: ConnectionState;
  error: string | null;
  syncedAt: number;
}
export interface LobbyState extends Lobby {
  pendingLeave: boolean;
  firstAfterHello: boolean;
}

export const CONNECTION_ERROR = 'Не вдалося підключитися до сервера. Перевірте з’єднання.';
export const SESSION_REFUSED = 1008;
export const REPLACED = 4000;

export function emptyLobby(): LobbyState {
  return {
    battle: null,
    queue: null,
    queueNotice: null,
    connection: 'idle',
    error: null,
    syncedAt: 0,
    pendingLeave: false,
    firstAfterHello: false,
  };
}

export function disconnect(state: LobbyState, code: number): LobbyState {
  const message =
    code === SESSION_REFUSED
      ? 'Сесію завершено. Увійдіть знову, щоб продовжити.'
      : code === REPLACED
        ? 'Гра відкрита в іншій вкладці. Оновіть сторінку, щоб продовжити тут.'
        : null;
  return {
    ...state,
    queue: null,
    queueNotice: state.queue ? 'interrupted' : state.queueNotice,
    connection: message ? 'closed' : 'reconnecting',
    error: message ?? state.error,
  };
}

export function afterCommand(state: LobbyState, frame: ClientFrame, sent: boolean): LobbyState {
  if (frame.type === 'leave_room' || frame.type === 'queue_leave') {
    // Leave takes effect locally while offline. Complete it on the next hello.
    return {
      ...state,
      battle: frame.type === 'leave_room' ? null : state.battle,
      queue: null,
      queueNotice: null,
      pendingLeave: !sent,
    };
  }
  if (!sent) return { ...state, error: CONNECTION_ERROR };
  if (frame.type === 'queue_join') return { ...state, queueNotice: null };
  return state;
}

export function receive(
  state: LobbyState,
  frame: ServerFrame,
  now: number,
  resume: { roomCode: string; seed: number } | null,
): { next: LobbyState; send?: ClientFrame } {
  if (frame.type === 'welcome') return { next: state };
  if (frame.type === 'error') {
    if (
      state.battle?.treasure &&
      (frame.code === 'stale_wave' || frame.code === 'loot_unavailable')
    )
      return { next: state };
    return { next: { ...state, error: frame.message } };
  }
  const first = state.firstAfterHello;
  if (first && state.pendingLeave)
    return {
      next: { ...state, firstAfterHello: false, pendingLeave: false },
      send: { type: 'leave_room' },
    };
  const update = { ...state, firstAfterHello: false, syncedAt: now, error: null };
  if (frame.type === 'queue')
    return {
      next: {
        ...update,
        queue: frame.queue,
        queueNotice: frame.queue
          ? null
          : frame.reason === 'expired'
            ? 'expired'
            : state.queueNotice,
      },
    };
  if (first && !frame.battle && resume)
    return {
      next: { ...state, firstAfterHello: false },
      send: { type: 'resume', roomCode: resume.roomCode, seed: resume.seed },
    };
  return {
    next: {
      ...update,
      battle: frame.battle,
      queue: frame.battle ? null : state.queue,
      queueNotice: frame.battle ? null : state.queueNotice,
    },
  };
}
