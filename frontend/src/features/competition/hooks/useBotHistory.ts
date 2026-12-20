import { useEffect, useState } from 'react';
import { loadBotHistory, type SavedBotMatch } from '../../../services/botHistory';
import { PROGRESS_DIRTY_EVENT, PROGRESS_SYNCED_EVENT } from '../../../services/progressSync';

export function useBotHistory(playerId?: string | null): SavedBotMatch[] {
  const owner = playerId || 'guest';
  const [state, setState] = useState(() => ({
    owner,
    matches: loadBotHistory(playerId),
  }));

  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== owner) return;
      setState({ owner, matches: loadBotHistory(playerId) });
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener(PROGRESS_DIRTY_EVENT, refresh);
    return () => {
      window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
      window.removeEventListener(PROGRESS_DIRTY_EVENT, refresh);
    };
  }, [owner, playerId]);

  return state.owner === owner ? state.matches : loadBotHistory(playerId);
}
