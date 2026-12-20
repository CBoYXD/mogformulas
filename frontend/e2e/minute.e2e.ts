import { waitForContestWindow } from './contest';
import { test, expect } from '@playwright/test';
import { account, authenticate, readDatabase, assertFits } from './accounts';

test('a duplicate ranked-minute answer cannot change score or consume another prompt', async ({
  page,
}) => {
  await waitForContestWindow();
  await page.goto('/#leaderboard/minute');
  const uid = await authenticate(page, account('Назар'));
  await page.getByRole('button', { name: 'Почати · 60 с' }).click();
  await expect(page.getByText('Запитання 1', { exact: true })).toBeVisible();
  const root = '/api/ratings/minute';
  const done = page.waitForResponse((response) => response.url().endsWith(root + '/answer'));
  await page.locator('main button.ui-choice').first().click();
  const answer = await done;
  const body = answer.request().postDataJSON();
  const next = await answer.json();
  expect(next.answered).toBe(1);
  expect(next.prompt).toBeTruthy();
  const before = readDatabase('minute', uid);
  expect(before).toMatchObject([{ answered: 1, score: next.score }]);
  // Replay the exact request that crossed Vite, then a conflicting pick at the same index.
  for (const data of [body, { ...body, choice: (body.choice + 1) % 4 }]) {
    const response = await page.request.post(root + '/answer', { data });
    expect(response.status()).toBe(200);
    expect(await response.json(), 'duplicate pick must keep the next prompt').toMatchObject({
      answered: 1,
      score: next.score,
      prompt: next.prompt,
    });
  }
  await page.reload();
  await expect(page.getByText('Запитання 2', { exact: true })).toBeVisible();
  expect(readDatabase('minute', uid)).toEqual(before);
  await assertFits(page);
});
