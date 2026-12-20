import { defaults, decodeAppearance, type Appearance } from '../engine/appearance';
import { notifyProgressChanged } from '../../../services/progressSync';

const key = (owner: string) => 'mogformulas.appearance.v1.' + owner;

export function hasSavedAppearance(owner: string): boolean {
  try {
    return localStorage.getItem(key(owner)) !== null;
  } catch {
    return false;
  }
}

export function readAppearance(owner: string): Appearance {
  try {
    return decodeAppearance(JSON.parse(localStorage.getItem(key(owner)) || 'null'));
  } catch {
    return defaults();
  }
}

export function saveAppearance(owner: string, settings: Appearance, silent = false) {
  try {
    localStorage.setItem(key(owner), JSON.stringify(settings));
    if (!silent) notifyProgressChanged(owner);
    return true;
  } catch {
    return false;
  }
}

export function clearAppearance(owner: string): void {
  try {
    localStorage.removeItem(key(owner));
  } catch {
    // ignore storage errors
  }
}
