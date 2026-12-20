import { useRef, useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { recordDuel } from '../services/battleReview';
import { loadGameProgress, saveGameProgress } from '../services/gameProgress';
import { reward } from '../engine/games/rewards';
import { useBattleSocket } from './useBattleSocket';

export function useDuel(enterRoom: () => void) {
  const { profile, playerId, recordFormulaResult, refreshAccount } = usePlayer();
  const battleSocket = useBattleSocket(profile.isAuthenticated ? profile.uid : null, enterRoom);
  const { battle } = battleSocket;
  const inMatch = Boolean(battle && battle.status !== 'finished' && battle.status !== 'cancelled');
  const refreshedBattleRef = useRef<string | null>(null);

  // Practice counts towards learning, while only rated games change the account.
  useEffect(() => {
    if (!battle || battle.status !== 'finished' || !battle.result) return;
    const key = `${battle.roomCode}-${battle.seed}`;
    if (refreshedBattleRef.current === key) return;
    refreshedBattleRef.current = key;
    recordDuel(battle, playerId, recordFormulaResult);
    if (battle.mode === 'treasure' && battle.format === 'duel') {
      const score = battle.result.seats.find(
        (seat) => seat.seatIndex === battle.youSeatIndex,
      )?.score;
      if (score) {
        const saved = loadGameProgress(playerId);
        const next = reward(saved, { type: 'treasure', score, duel: key });
        if (next !== saved) saveGameProgress(next, playerId);
      }
    }
    if (!battle.settings) void refreshAccount();
  }, [battle, playerId, recordFormulaResult, refreshAccount]);

  return { battleSocket, battle, inMatch };
}
