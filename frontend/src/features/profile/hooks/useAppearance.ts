import { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../../../services/sound';
import { PROGRESS_SYNCED_EVENT } from '../../../services/progressSync';
import type { SrsMap } from '../../../types/curriculum';
import { type Appearance } from '../engine/appearance';
import { hasLaurel } from '../../memory/engine/report';
import { readAppearance, saveAppearance } from '../services/appearance';

const read = (owner: string) => ({ value: readAppearance(owner), saved: true });

export function useAppearance(owner: string, srs: SrsMap) {
  const [state, setState] = useState(() => read(owner));
  const earned = useMemo(() => hasLaurel(srs), [srs]);
  const appearance: Appearance =
    state.value.frame === 'laurel' && !earned ? { ...state.value, frame: 'plain' } : state.value;
  useEffect(() => {
    const onSynced = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== owner) return;
      setState(read(owner));
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, onSynced);
  }, [owner]);
  useEffect(() => {
    soundEngine.pack = appearance.sound;
    document.documentElement.dataset.accent = appearance.accent;
    document.documentElement.dataset.formula = appearance.formula;
    document.documentElement.dataset.frame = appearance.frame;
  }, [appearance.sound, appearance.accent, appearance.formula, appearance.frame]);
  function changeAppearance(patch: Partial<Appearance>) {
    const value = { ...appearance, ...patch };
    setState({ value, saved: saveAppearance(owner, value) });
    if (patch.sound) {
      soundEngine.pack = patch.sound;
      soundEngine.playCorrect('classic', 1);
    }
  }
  return { appearance, changeAppearance, appearanceSaved: state.saved, earnedLaurel: earned };
}
