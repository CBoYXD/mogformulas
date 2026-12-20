import { useEffect, useEffectEvent, useState } from 'react';
import { battleActions, type BattleActions } from '../features/competition/engine/commands';
import { emptyLobby, type Lobby } from '../features/competition/engine/lobby';
import { saveResume } from '../services/battleResume';
import { openBattleSession } from '../services/battleSession';

export type { BattleActions } from '../features/competition/engine/commands';
export type { QueueNotice } from '../features/competition/engine/lobby';
export interface BattleSocket extends Lobby {
  actions: BattleActions;
}

const idle: BattleSocket = { ...emptyLobby(), actions: battleActions(() => {}) };

export function useBattleSocket(
  playerId: string | null | undefined,
  onNewRoom?: () => void,
): BattleSocket {
  const [current, setCurrent] = useState<{ owner: string; view: BattleSocket } | null>(null);
  const enter = useEffectEvent(() => onNewRoom?.());
  useEffect(() => {
    if (!playerId) {
      saveResume(null, null);
      return;
    }
    const actions = battleActions((frame) => client.send(frame));
    const client = openBattleSession(
      playerId,
      (state) => setCurrent({ owner: playerId, view: { ...state, actions } }),
      () => enter(),
    );
    return client.close;
  }, [playerId]);
  // Never render another account's private answers before effect cleanup.
  return current && current.owner === playerId ? current.view : idle;
}
