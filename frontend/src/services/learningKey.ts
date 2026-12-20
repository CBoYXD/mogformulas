// Keep the original installation's IndexedDB and localStorage keys in place. On upgrade,
// associate them with the profile already on the device, before the account request resolves.
const LEGACY_OWNER = 'mogformulas.learning.legacyOwner';

export function pinLegacyProgress(uid?: string | null) {
  try {
    if (!localStorage.getItem(LEGACY_OWNER)) localStorage.setItem(LEGACY_OWNER, uid || 'guest');
  } catch {
    /* The in-memory profile is still usable. */
  }
}

export function learningKey(base: string, playerId = 'guest') {
  let original = 'guest';
  try {
    original = localStorage.getItem(LEGACY_OWNER) || 'guest';
  } catch {
    /* localStorage unavailable */
  }
  return original === playerId ? base : base + '.' + playerId;
}
