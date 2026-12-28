import { useEffect, useLayoutEffect, useState } from 'react';
import { soundEngine } from '../../../services/sound';
import { loadTheme, saveTheme } from '../../../services/theme';
import type { WorldMode } from '../../../types/curriculum';
import { loadPreferences, loadSound, savePreferences, saveSound } from '../services/preferences';

export function useDevicePreferences() {
  const [theme, setTheme] = useState(loadTheme);
  const [soundEnabled, setSoundEnabled] = useState(loadSound);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Keep the phone's browser bar in the page colour of the chosen theme.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        getComputedStyle(document.documentElement).getPropertyValue('--ui-page').trim(),
      );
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
