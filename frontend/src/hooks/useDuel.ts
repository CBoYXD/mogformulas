import { useRef, useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { recordDuel } from '../services/battleReview';
import { useBattleSocket } from './useBattleSocket';

export function useDuel(enterRoom: () => void) {
  const { profile, playerId, recordFormulaResult, refreshAccount } = usePlayer();
  const battleSocket = useBattleSocket(profile.isAuthenticated ? profile.uid : null, enterRoom);
  const { battle } = battleSocket;
  const inMatch = Boolean(battle && battle.status !== 'finished' && battle.status !== 'cancelled');
  const refreshedBattleRef = useRef<string | null>(null);

  useEffect(() => {
    if (!battle || battle.status !== 'finished' || !battle.result) return;
    const key = `${battle.roomCode}-${battle.seed}`;
    if (refreshedBattleRef.current === key) return;
    refreshedBattleRef.current = key;
    if (battle.settings?.kind !== 'bot') {
      recordDuel(battle, playerId, recordFormulaResult);
      if (!battle.settings) void refreshAccount();
    }
  }, [battle, playerId, recordFormulaResult, refreshAccount]);

  return { battleSocket, battle, inMatch };
}
