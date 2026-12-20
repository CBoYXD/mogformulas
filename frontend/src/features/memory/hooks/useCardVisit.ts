import { useEffect, useState } from 'react';
import { visitCard } from '../services/visits';

export function useCardVisit(owner?: string, id?: string) {
  const [saved, setSaved] = useState<{ owner: string; id: string; count?: number }>();
  useEffect(() => {
    if (!owner || !id) return;
    // A card must actually reach a frame. Cancel transient mounts (including
    // StrictMode's development check) before counting a view.
    let active = true;
    const frame = requestAnimationFrame(() => {
      void visitCard(owner, id).then((count) => {
        if (active) setSaved({ owner, id, count });
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [owner, id]);
  return saved && saved.owner === owner && saved.id === id ? saved.count : undefined;
}
