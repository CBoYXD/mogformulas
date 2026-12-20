import { learningKey } from '../../../services/learningKey';
import { isWorldMode, type WorldMode } from '../../../types/curriculum';

const PREFS = 'formularium_prefs_v2';
const SOUND = 'mogformulas.device.sound';

interface Preferences {
  world: WorldMode;
  selectedTopicIds: string[];
}

function read(key: string): Partial<Preferences & { soundEnabled: boolean }> {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (data && typeof data === 'object') return data;
  } catch {
    // A malformed or unavailable cache does not prevent practice.
  }
  return {};
}

export function loadPreferences(owner: string, fallback?: WorldMode): Preferences {
  const saved = read(learningKey(PREFS, owner));
  return {
    world: isWorldMode(saved.world) ? saved.world : isWorldMode(fallback) ? fallback : 'classic',
    selectedTopicIds: Array.isArray(saved.selectedTopicIds)
      ? saved.selectedTopicIds.filter((id) => typeof id === 'string')
      : [],
  };
}

export function savePreferences(owner: string, prefs: Preferences) {
  try {
    localStorage.setItem(learningKey(PREFS, owner), JSON.stringify(prefs));
  } catch {
    // Changes still apply for the current session.
  }
}

// Mute belongs to the device. Signing in must never enable audio in a quiet room.
export function loadSound() {
  try {
    const value = localStorage.getItem(SOUND);
    if (value !== null) return value !== 'off';
  } catch {
    return true;
  }
  return read(PREFS).soundEnabled !== false;
}

export function saveSound(enabled: boolean) {
  try {
    localStorage.setItem(SOUND, enabled ? 'on' : 'off');
  } catch {
    // Changes still apply for the current session.
  }
}
