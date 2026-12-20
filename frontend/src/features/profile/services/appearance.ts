import { defaults, decodeAppearance, type Appearance } from '../engine/appearance';

const key = (owner: string) => 'mogformulas.appearance.v1.' + owner;

export function readAppearance(owner: string): Appearance {
  try {
    return decodeAppearance(JSON.parse(localStorage.getItem(key(owner)) || 'null'));
  } catch {
    return defaults();
  }
}

export function saveAppearance(owner: string, settings: Appearance) {
  try {
    localStorage.setItem(key(owner), JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
