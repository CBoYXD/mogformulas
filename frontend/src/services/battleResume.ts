import type { BattleView } from '../types/battle';

const KEY = 'formulariumBattleResume';
interface Ticket {
  roomCode: string;
  seed: number;
  owner?: string;
}

export function readResume(owner: string): Ticket | null {
  try {
    const ticket = JSON.parse(
      window.sessionStorage.getItem(KEY) ?? 'null',
    ) as Partial<Ticket> | null;
    if (!ticket || typeof ticket.roomCode !== 'string' || typeof ticket.seed !== 'number')
      return null;
    // Old tabs have no owner. The server still checks that the requester played in this room.
    if (ticket.owner !== undefined && ticket.owner !== owner) return null;
    return { roomCode: ticket.roomCode, seed: ticket.seed };
  } catch {
    return null;
  }
}

export function saveResume(owner: string | null, battle: BattleView | null) {
  try {
    // Replay runs have no separate persistent result. Keep their ticket only during play.
    const completedReplay = battle?.settings?.kind === 'ghost' && battle.status === 'finished';
    if (owner && battle && battle.status !== 'cancelled' && !completedReplay) {
      const { roomCode, seed } = battle;
      window.sessionStorage.setItem(KEY, JSON.stringify({ roomCode, seed, owner }));
    } else window.sessionStorage.removeItem(KEY);
  } catch {
    // A live room can still be restored by the server when sessionStorage is unavailable.
  }
}
