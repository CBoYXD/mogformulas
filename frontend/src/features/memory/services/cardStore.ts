import { idbGet, idbSet } from '../../../services/indexedStore';
import { learningKey } from '../../../services/learningKey';
import { withStorageLock } from '../../../services/storageLock';
import { getStudyCard } from '../../../data/curatedCatalog';

type Entries<T> = { changed: number; values: Record<string, T> };

// The revision covers deletions too. A missing or older cache cannot resurrect
// deleted associations or counts after the player clears their learning data.
export function cardStore<T>(base: string, parse: (item: unknown) => T | undefined) {
  function decode(raw: unknown): Entries<T> {
    const entries: Entries<T> = { changed: 0, values: {} };
    if (
      !raw ||
      typeof raw !== 'object' ||
      !('values' in raw) ||
      !raw.values ||
      typeof raw.values !== 'object' ||
      !('changed' in raw) ||
      typeof raw.changed !== 'number' ||
      !Number.isSafeInteger(raw.changed) ||
      raw.changed < 0 ||
      raw.changed >= Number.MAX_SAFE_INTEGER
    )
      return entries;
    entries.changed = raw.changed;
    for (const [id, value] of Object.entries(raw.values)) {
      const item = parse(value);
      if (item !== undefined && getStudyCard(id)) entries.values[id] = item;
    }
    return entries;
  }

  async function read(key: string) {
    const backup = decode(await idbGet<unknown>(key));
    try {
      const cache = decode(JSON.parse(localStorage.getItem(key) || 'null'));
      return cache.changed >= backup.changed ? cache : backup;
    } catch {
      return backup;
    }
  }

  function update(owner: string, change: (entries: Entries<T>) => void) {
    const key = learningKey(base, owner);
    return withStorageLock(key, async () => {
      const entries = await read(key);
      change(entries);
      entries.changed = Math.max(Date.now(), entries.changed + 1);
      let cached = false;
      try {
        localStorage.setItem(key, JSON.stringify(entries));
        cached = true;
      } catch {
        // Save to IndexedDB when localStorage is unavailable or full.
      }
      return (await idbSet(key, entries)) || cached;
    });
  }

  return {
    async get(owner: string, id: string) {
      if (getStudyCard(id)) return (await read(learningKey(base, owner))).values[id];
    },
    async change(owner: string, id: string, edit: (value?: T) => T | undefined) {
      if (!getStudyCard(id)) return false;
      return update(owner, ({ values }) => {
        const value = edit(values[id]);
        if (value === undefined) delete values[id];
        else values[id] = value;
      });
    },
    clear(owner: string) {
      return update(owner, (entries) => {
        entries.values = {};
      });
    },
  };
}
