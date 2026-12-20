import { useEffect, useState } from 'react';
import { soundEngine } from '../../../services/sound';
import { loadTheme, saveTheme } from '../../../services/theme';
import type { WorldMode } from '../../../types/curriculum';
import { loadPreferences, loadSound, savePreferences, saveSound } from '../services/preferences';

export function useDevicePreferences() {
  const [theme, setTheme] = useState(loadTheme);
  const [soundEnabled, setSoundEnabled] = useState(loadSound);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);
  useEffect(() => {
    soundEngine.enabled = soundEnabled;
    saveSound(soundEnabled);
  }, [soundEnabled]);
  return { theme, setTheme, soundEnabled, setSoundEnabled };
}

/** Mount under the player key. Opening a second tab does not rewrite stored choices. */
export function useStudyPreferences(owner: string, defaultWorld?: WorldMode) {
  const [prefs, setPrefs] = useState(() => loadPreferences(owner, defaultWorld));
  function change(patch: Partial<typeof prefs>) {
    const next = { ...prefs, ...patch };
    savePreferences(owner, next);
    setPrefs(next);
  }
  return {
    selectedWorld: prefs.world,
    selectedTopicIds: prefs.selectedTopicIds,
    setSelectedWorld: (world: WorldMode) => change({ world }),
    setSelectedTopicIds: (selectedTopicIds: string[]) => change({ selectedTopicIds }),
  };
}
