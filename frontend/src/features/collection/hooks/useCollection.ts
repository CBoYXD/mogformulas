import { useMemo, useEffect, useState } from 'react';
import { usePlayer } from '../../../context/PlayerContext';
import { loadGameProgress, watchGameProgress } from '../../../services/gameProgress';
import { pinAward } from '../../profile/engine/appearance';
import { album, showcase } from '../engine/album';

export function useCollection() {
  const { playerId, appearance, changeAppearance, srs } = usePlayer();
  const [games, setGames] = useState(() => loadGameProgress(playerId));
  useEffect(() => watchGameProgress(playerId, setGames), [playerId]);
  const items = useMemo(() => album(srs, games), [games, srs]);
  const pins = showcase(items.earned, appearance.showcase);
  function pin(id: string) {
    if (!items.earned.has(id)) return;
    changeAppearance({
      showcase: pinAward(
        pins.map((p) => p.id),
        id,
      ),
    });
  }
  return { items, pins, pin, games };
}
