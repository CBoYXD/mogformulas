import { idbGet } from '../../../services/indexedStore';
import { PROGRESS_SYNCED_EVENT } from '../../../services/progressSync';
import { loadSrsSync, readSrsCache, saveSrs, srsKey } from '../../../services/storage';
import { withStorageLock } from '../../../services/storageLock';
import type { SrsMap } from '../../../types/curriculum';
import { mergeReviews } from '../engine/reconcile';

type Edit = (current: SrsMap) => SrsMap;

// A store belongs to one local player. Apply edits immediately for the next
// question, then repeat the pure edit on the latest committed state under the
// same lock in every tab. A stale snapshot never replaces a newer answer.
export function openReviews(owner: string) {
  const key = srsKey(owner);
  const listeners = new Set<() => void>();
  let snapshot = loadSrsSync(owner);
  let committed = snapshot;
  let revision = 0;

  function publish(next: SrsMap) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function sync(edit?: Edit) {
    const token = ++revision;
    if (edit) publish(edit(snapshot));
    void withStorageLock(key, async () => {
      const backup = await idbGet<SrsMap>(key);
      const local = readSrsCache(owner);
      const current = !local && !backup ? committed : mergeReviews(local ?? {}, backup);
      committed = edit ? edit(current) : current;
      if (edit || current !== local || !backup || mergeReviews(backup, current) !== backup)
        await saveSrs(committed, owner);
      if (token === revision) publish(committed);
    });
  }

  function changed(event: StorageEvent) {
    if (event.key === key && event.newValue !== null) sync();
  }

  function synced(event: Event) {
    if ((event as CustomEvent<string>).detail === owner) sync();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        window.addEventListener('storage', changed);
        window.addEventListener(PROGRESS_SYNCED_EVENT, synced);
        sync();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          window.removeEventListener('storage', changed);
          window.removeEventListener(PROGRESS_SYNCED_EVENT, synced);
        }
      };
    },
    edit: (change: Edit) => sync(change),
    mergeRemote: (remote: SrsMap) => sync((current) => mergeReviews(current, remote)),
    reset: () => sync(() => ({})),
  };
}
