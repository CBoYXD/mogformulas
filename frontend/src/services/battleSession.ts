import {
  afterCommand,
  CONNECTION_ERROR,
  disconnect,
  emptyLobby,
  receive,
  type LobbyState,
} from '../features/competition/engine/lobby';
import type { ClientFrame } from '../types/battle';
import { openBattleSocket } from './battleSocket';
import { readResume, saveResume } from './battleResume';

/** One connection owns one player's current server snapshot, including during reconnects. */
export function openBattleSession(
  owner: string,
  publish: (state: LobbyState) => void,
  enter: () => void,
) {
  let state = emptyLobby();
  function update(next: LobbyState) {
    if (state === next) return;
    state = next;
    publish(state);
  }
  const socket = openBattleSocket({
    onOpening: (reconnecting) =>
      update({ ...state, connection: reconnecting ? 'reconnecting' : 'connecting' }),
    onOpen() {
      update({ ...state, connection: 'open', error: null, firstAfterHello: true });
      socket.send({ type: 'hello', expectedUid: owner });
    },
    onError: () => update({ ...state, error: CONNECTION_ERROR }),
    onClose(code) {
      update(disconnect(state, code));
      return state.connection === 'reconnecting';
    },
    onFrame(frame) {
      const previous = state.battle;
      const ticket =
        state.firstAfterHello && frame.type === 'battle' && !frame.battle
          ? readResume(owner)
          : null;
      const { next, send } = receive(state, frame, Date.now(), ticket);
      if (send && !socket.send(send)) {
        update(afterCommand(next, send, false));
        return;
      }
      if (frame.type === 'battle' && !send) {
        const current = next.battle;
        if (current && (previous?.roomCode !== current.roomCode || previous.seed !== current.seed))
          enter();
        saveResume(owner, current);
      }
      update(next);
    },
  });
  return {
    send(frame: ClientFrame) {
      if (frame.type === 'leave_room') saveResume(owner, null);
      update(afterCommand(state, frame, socket.send(frame)));
    },
    close: socket.close,
  };
}
