import { test, expect } from '@playwright/test';
import { account, authenticate, readDatabase, signOut } from './accounts';

test('a legacy unsent result stays with its original owner when another player signs in', async ({
  page,
}) => {
  await page.goto('/#progress');
  const owner = account('Данило');
  const first = await authenticate(page, owner);
  // Simulate a real upgrade: the unqualified keys belong to the signed-in profile at installation.
  await page.evaluate(() => localStorage.removeItem('mogformulas.learning.legacyOwner'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Мій прогрес' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('mogformulas.learning.legacyOwner'))).toBe(
    first,
  );
  await signOut(page);
  const queued = {
    id: 'old-offline-session',
    timestamp: 1723456789012,
    score: 20,
    correctCount: 2,
    totalCount: 2,
    bestStreak: 2,
    world: 'classic',
    sessionType: 'training',
    synced: false,
  };
  await page.evaluate(
    (result) => localStorage.setItem('formularium_sync_queue_v2', JSON.stringify([result])),
    queued,
  );
  await page.reload();
  const update = page.waitForResponse((r) => r.url().endsWith('/api/users/me'));
  const other = await authenticate(page, account('Олександр'));
  expect((await update).status()).toBe(200);
  await page.goto('/#progress/profile');
  await expect(page.getByRole('heading', { name: 'Олександр' })).toBeVisible();
  expect(
    readDatabase('offline', other),
    'another player must never receive my offline result',
  ).toEqual([]);
  await signOut(page);
  const upload = page.waitForResponse((r) => r.url().endsWith('/api/ratings/offline'));
  expect(await authenticate(page, owner, 'login')).toEqual(first);
  expect((await upload).status()).toBe(200);
  await expect
    .poll(() => readDatabase('offline', first))
    .toEqual([{ total_score: 20, games_played: 1 }]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Данило' })).toBeVisible();
  const summary = (await (await page.request.get('/api/auth/me')).json()).offline;
  expect(summary).toMatchObject({ gamesPlayed: 1, totalScore: 20 });
  expect(readDatabase('offline', other)).toEqual([]);
});
