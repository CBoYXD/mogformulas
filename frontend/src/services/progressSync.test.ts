import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialSrsRecord } from '../engine/srs';
import { loadBotHistory, replaceBotHistory, type SavedBotMatch } from './botHistory';
import { loadProgress as loadCourseProgress, saveProgress as saveCourseProgress } from './courseProgress';
import { loadGameProgress, saveGameProgress } from './gameProgress';
import { readSrsCache, srsKey } from './storage';
import { defaults } from '../features/profile/engine/appearance';
import {
  hasSavedAppearance,
  readAppearance,
  saveAppearance,
} from '../features/profile/services/appearance';
import {
  PROGRESS_DIRTY_EVENT,
  PROGRESS_SYNCED_EVENT,
  applyRemoteSnapshot,
  clearLocalGuestProgress,
  clearPendingReset,
  clearProgressDirty,
  deleteAccountProgress,
  isPendingReset,
  isProgressDirty,
  markPendingReset,
  markProgressDirty,
  migrateGuestProgressToAccount,
  syncAccountProgress,
} from './progressSync';

function withMockBrowser<T>(
  run: (ctx: { storage: Map<string, string>; events: Array<{ type: string; detail: unknown }> }) => Promise<T> | T,
): Promise<T> {
  const storage = new Map<string, string>();
  const events: Array<{ type: string; detail: unknown }> = [];
  const origStorage = globalThis.localStorage;
  const origWindow = (globalThis as { window?: unknown }).window;
  const origFetch = globalThis.fetch;

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
    },
  });

  const target = new EventTarget();
  const mockWindow = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: (event: Event) => {
      events.push({ type: event.type, detail: (event as CustomEvent).detail });
      return target.dispatchEvent(event);
    },
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: mockWindow,
  });

  return Promise.resolve()
    .then(() => run({ storage, events }))
    .finally(() => {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: origStorage });
      Object.defineProperty(globalThis, 'window', { configurable: true, value: origWindow });
      globalThis.fetch = origFetch;
    });
}

function makeBotMatch(id: string, playedAt = '2026-12-20T10:00:00Z'): SavedBotMatch {
  return {
    id,
    playedAt,
    botId: 'maksym',
    botName: 'Максим',
    botRating: 1000,
    format: 'duel',
    topic: 'all',
    difficulty: 'medium',
    myScore: 600,
    theirScore: 400,
    outcome: 'win',
    answered: 8,
    mistakes: 2,
    rounds: [],
  };
}

test('pendingReset flag is persisted per owner and ignores guest', async () => {
  await withMockBrowser(() => {
    assert.equal(isPendingReset('u1'), false);
    assert.equal(isPendingReset('u2'), false);
    markPendingReset('u1');
    markPendingReset('guest');
    assert.equal(isPendingReset('u1'), true);
    assert.equal(isPendingReset('u2'), false);
    assert.equal(isPendingReset('guest'), false);
    clearPendingReset('u1');
    assert.equal(isPendingReset('u1'), false);
  });
});

test('deleteAccountProgress preserves post-reset dirty flag so offline study after reset still syncs', async () => {
  await withMockBrowser(async () => {
    const calls: Array<{ url: string; method?: string }> = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), method: init?.method });
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    markPendingReset('u1');
    markProgressDirty('u1');
    await deleteAccountProgress('u1');
    clearPendingReset('u1');

    assert.deepEqual(calls, [{ url: '/api/progress', method: 'DELETE' }]);
    assert.equal(isPendingReset('u1'), false);
    assert.equal(isProgressDirty('u1'), true);
    clearProgressDirty('u1');
    assert.equal(isProgressDirty('u1'), false);
  });
});

test('clearLocalGuestProgress wipes all guest stores without emitting account dirty events', async () => {
  await withMockBrowser(async ({ storage, events }) => {
    const rec = { ...createInitialSrsRecord('p-dc-2', 1000), lastReviewedAt: 1000, correctCount: 1 };
    storage.set(srsKey('guest'), JSON.stringify({ 'p-dc-2': rec }));
    saveCourseProgress(
      { reviews: { 'alg/a': { completed: 100, passes: 1, due: 200 } } },
      'guest',
      true,
    );
    saveGameProgress({ blitz: 400, survival: 0, reactor: 0, lab: 0 }, 'guest', true);
    replaceBotHistory([makeBotMatch('b-guest')], 'guest');
    saveAppearance('guest', { ...defaults(), accent: 'ocean' }, true);
    events.length = 0;

    await clearLocalGuestProgress();

    assert.equal(readSrsCache('guest'), null);
    assert.deepEqual(loadCourseProgress('guest'), { reviews: {} });
    assert.equal(loadGameProgress('guest').blitz, 0);
    assert.deepEqual(loadBotHistory('guest'), []);
    assert.equal(hasSavedAppearance('guest'), false);
    assert.equal(
      events.some((e) => e.type === PROGRESS_DIRTY_EVENT),
      false,
    );
  });
});

test('migrateGuestProgressToAccount merges guest data into account, clears guest, and isolates future accounts', async () => {
  await withMockBrowser(async ({ storage }) => {
    const guestRec = {
      ...createInitialSrsRecord('p-dc-2', 2000),
      lastReviewedAt: 2000,
      correctCount: 2,
    };
    storage.set(srsKey('guest'), JSON.stringify({ 'p-dc-2': guestRec }));
    saveCourseProgress(
      { reviews: { 'alg/a': { completed: 100, passes: 1, due: 200 } } },
      'guest',
      true,
    );
    saveGameProgress({ blitz: 500, survival: 200, reactor: 0, lab: 0 }, 'guest', true);
    replaceBotHistory([makeBotMatch('b1')], 'guest');
    saveAppearance('guest', { ...defaults(), accent: 'mint' }, true);
    // Existing saved appearance on user A should not be overwritten by guest appearance.
    saveAppearance('user-a', { ...defaults(), accent: 'iris' }, true);

    const migratedA = await migrateGuestProgressToAccount('user-a');
    assert.equal(migratedA, true);

    assert.equal(readSrsCache('user-a')?.['p-dc-2']?.correctCount, 2);
    assert.equal(loadCourseProgress('user-a').reviews['alg/a']?.completed, 100);
    assert.equal(loadGameProgress('user-a').blitz, 500);
    assert.equal(loadBotHistory('user-a')[0]?.id, 'b1');
    assert.equal(readAppearance('user-a').accent, 'iris');
    assert.equal(isProgressDirty('user-a'), true);

    // Guest storage is now completely empty.
    assert.equal(readSrsCache('guest'), null);
    assert.deepEqual(loadCourseProgress('guest'), { reviews: {} });
    assert.equal(loadGameProgress('guest').blitz, 0);
    assert.deepEqual(loadBotHistory('guest'), []);
    assert.equal(hasSavedAppearance('guest'), false);

    // A second account signing in later on the same browser does not inherit user A's guest data.
    const migratedB = await migrateGuestProgressToAccount('user-b');
    assert.equal(migratedB, false);
    assert.equal(readSrsCache('user-b'), null);
    assert.equal(loadGameProgress('user-b').blitz, 0);
    assert.deepEqual(loadBotHistory('user-b'), []);
    assert.equal(isProgressDirty('user-b'), false);
  });
});

test('applyRemoteSnapshot updates local stores silently and dispatches PROGRESS_SYNCED_EVENT', async () => {
  await withMockBrowser(({ events }) => {
    let mergedSrsKeys: string[] = [];
    const rec = { ...createInitialSrsRecord('p-dc-2', 3000), lastReviewedAt: 3000, correctCount: 3 };

    applyRemoteSnapshot(
      'u1',
      {
        srs: { 'p-dc-2': rec },
        courses: { reviews: { 'phy/ohm': { completed: 300, passes: 2, due: 400 } } },
        games: { blitz: 750, survival: 0, reactor: 0, lab: 0 },
        botHistory: [makeBotMatch('b-remote')],
        appearance: { accent: 'ocean', avatar: 'atom' },
      },
      (remote) => {
        mergedSrsKeys = Object.keys(remote);
      },
    );

    assert.deepEqual(mergedSrsKeys, ['p-dc-2']);
    assert.equal(loadCourseProgress('u1').reviews['phy/ohm']?.passes, 2);
    assert.equal(loadGameProgress('u1').blitz, 750);
    assert.equal(loadBotHistory('u1')[0]?.id, 'b-remote');
    assert.equal(readAppearance('u1').accent, 'ocean');
    assert.equal(isProgressDirty('u1'), false);
    assert.ok(events.some((e) => e.type === PROGRESS_SYNCED_EVENT && e.detail === 'u1'));
    assert.equal(
      events.some((e) => e.type === PROGRESS_DIRTY_EVENT),
      false,
    );
  });
});

test('syncAccountProgress skips applying stale server snapshot if reset happened mid-flight', async () => {
  await withMockBrowser(async ({ events }) => {
    let merged = false;
    globalThis.fetch = (async () => {
      // Simulate user triggering reset while /progress/sync is in flight.
      markPendingReset('u1');
      return Response.json({
        srs: { 'p-dc-2': createInitialSrsRecord('p-dc-2', 5000) },
        courses: { reviews: { 'phy/ohm': { completed: 500, passes: 1, due: 600 } } },
        games: { blitz: 900, survival: 0, reactor: 0, lab: 0 },
        botHistory: [makeBotMatch('stale-bot')],
        appearance: { accent: 'ocean' },
        revision: 2,
        updatedAt: '2026-12-20T12:00:00Z',
      });
    }) as typeof fetch;

    await syncAccountProgress('u1', () => {
      merged = true;
    });

    assert.equal(merged, false);
    assert.deepEqual(loadCourseProgress('u1'), { reviews: {} });
    assert.equal(loadGameProgress('u1').blitz, 0);
    assert.deepEqual(loadBotHistory('u1'), []);
    assert.equal(isPendingReset('u1'), true);
    assert.equal(
      events.some((e) => e.type === PROGRESS_SYNCED_EVENT),
      false,
    );
  });
});
