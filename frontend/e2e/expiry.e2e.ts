import { test, expect } from '@playwright/test';
import { account, authenticate, readDatabase, assertFits } from './accounts';
import { waitForContestWindow } from './contest';

test('the real server deadline closes a reloaded minute and rejects a late pick', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await waitForContestWindow();
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/#leaderboard/minute');
  const user = account('Антон');
  const uid = await authenticate(page, user);
  const root = '/api/ratings/minute';
  await page.getByRole('button', { name: 'Почати · 60 с' }).click();
  await expect(page.getByText('Запитання 1', { exact: true })).toBeVisible();
  const answered = page.waitForResponse('**' + root + '/answer');
  await page.keyboard.press('1');
  const response = await answered;
  const attempt = await response.json();
  expect(attempt).toMatchObject({ answered: 1, reviews: [] });
  const stored = readDatabase('minute', uid);
  expect(stored).toMatchObject([{ answered: 1, score: attempt.score }]);
  await page.reload();
  await expect(page.getByText('Запитання 2', { exact: true })).toBeVisible();
  await assertFits(page);
  await expect(page.getByText(/Спробу завершено/)).toBeVisible({ timeout: 68_000 });
  await expect(page.getByRole('timer')).toHaveCount(0);
  const late = await page.request.post(root + '/answer', {
    data: { day: attempt.day, index: 1, choice: 1 },
  });
  expect(late.status()).toBe(200);
  const final = await late.json();
  expect(final).toMatchObject({ answered: 1, score: attempt.score, prompt: null, remainingMs: 0 });
  expect(final.reviews).toHaveLength(1);
  expect(await (await page.request.get(root)).json()).toEqual(final);
  const board = await (await page.request.get(root + '/board')).json();
  expect(board.entries.filter((row: { uid: string }) => row.uid === uid)).toEqual([
    { uid, callsign: user.callsign, score: attempt.score, answered: 1 },
  ]);
  await expect(page.getByText('Антон (ви)', { exact: true })).toBeVisible();
  expect(readDatabase('minute', uid)).toEqual(stored);
  await page.reload();
  await expect(page.getByText(/Спробу завершено/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Почати · 60 с' })).toHaveCount(0);
  await assertFits(page);
});
