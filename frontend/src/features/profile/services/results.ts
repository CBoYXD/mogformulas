import { recordOfflineSession } from '../../../services/api';
import { loadSyncQueue, savedQueue, saveSyncQueue } from '../../../services/storage';
import type { OfflineSyncItem, OfflineStats } from '../../../types/curriculum';
import { mergeResults, type SoloSessionResult } from '../engine/offline';
import { withStorageLock } from '../../../services/storageLock';

async function read(owner: string) {
  return mergeResults(await savedQueue(owner), loadSyncQueue(owner));
}

export function enqueue(owner: string, result: SoloSessionResult) {
  const timestamp = Date.now();
  const item: OfflineSyncItem = {
    id: 'sync-' + timestamp + '-' + Math.random().toString(36).slice(2),
    timestamp,
    score: result.totalScore,
    correctCount: result.correctCount,
    totalCount: result.answeredCount,
    bestStreak: result.bestStreak,
    world: result.world,
    sessionType: result.sessionType,
    synced: false,
  };
  return withStorageLock('mogformulas.results.' + owner, async () => {
    const queue = await read(owner);
    await saveSyncQueue([...queue, item], owner);
  });
}

export function synchronize(owner: string, stillActive: () => boolean) {
  return withStorageLock('mogformulas.results.' + owner, async () => {
    if (owner === 'guest' || !stillActive()) return;
    const queue = await read(owner);
    let latest: OfflineStats | undefined;
    for (const [index, item] of queue.entries()) {
      if (item.synced) continue;
      if (!stillActive()) break;
      try {
        latest = await recordOfflineSession(
          {
            sessionScore: item.score,
            correctCount: item.correctCount,
            answeredCount: item.totalCount,
            bestStreak: item.bestStreak,
          },
          owner,
        );
      } catch {
        break;
      }
      // A later rejection or account change must not replay an accepted prefix.
      queue[index] = { ...item, synced: true };
      await saveSyncQueue(queue, owner);
    }
    return latest;
  });
}
