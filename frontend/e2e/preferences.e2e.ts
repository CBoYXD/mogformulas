import { expect, test } from '@playwright/test';
import { account, authenticate, readDatabase, signOut } from './accounts';

test('shared device keeps the selected curriculum and duel mode with their owner', async ({
  page,
}) => {
  await page.goto('/#curriculum');
  const alice = account('Олена');
  const uid = await authenticate(page, alice);
  const topics = page.getByRole('button', { name: /^Обрати тему / });
  await topics.first().click();
  await expect(page.getByText('Обрано тем: 1')).toBeVisible();
  await page.getByRole('button', { name: 'Вимкнути звук' }).click();
  await page.goto('/#duels');
  const classic = page.getByTestId('world-card-classic');
  const treasure = page.getByTestId('world-card-treasure');
  await treasure.click();
  await expect(treasure).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(treasure).toHaveAttribute('aria-pressed', 'true');
  await signOut(page);
  const updated = page.waitForResponse((r) => r.url().endsWith('/api/users/me'));
  const other = await authenticate(page, account('Ярослав'));
  expect((await updated).ok()).toBe(true);
  expect(readDatabase('preferences', other)).toEqual([
    { preferred_world: 'classic', studied_count: 0, mastered_count: 0 },
  ]);
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Увімкнути звук' })).toBeVisible();
  await page.goto('/#curriculum');
  await expect(topics.first()).toHaveAttribute('aria-pressed', 'false');
  await topics.nth(1).click();
  await signOut(page);
  expect(await authenticate(page, alice, 'login')).toBe(uid);
  await page.reload();
  await expect(topics.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(topics.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/#duels');
  await expect(treasure).toHaveAttribute('aria-pressed', 'true');
});

test('signing in on a fresh browser preserves a saved account preference and learning counts', async ({
  page,
}) => {
  const player = account('Андрій');
  const register = await page.request.post('/api/auth/register', { data: player });
  expect(register.status()).toBe(201);
  const { uid } = await register.json();
  const saved = { preferredWorld: 'terminal', studiedCount: 12, masteredCount: 7 };
  expect((await page.request.put('/api/users/me', { data: saved })).ok()).toBe(true);
  expect((await page.request.post('/api/auth/logout')).ok()).toBe(true);
  await page.goto('/#duels');
  expect(await authenticate(page, player, 'login')).toBe(uid);
  await expect(page.getByTestId('world-card-terminal')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Відкрити профіль гравця' })).toBeVisible();
  expect(await (await page.request.get('/api/auth/me')).json()).toMatchObject(saved);
  await page.getByRole('button', { name: 'Відкрити профіль гравця' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Позивний/).fill('Андрій 2');
  await dialog.getByRole('button', { name: 'Зберегти позивний' }).click();
  await expect(dialog.getByText('Позивний збережено.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрити профіль' }).click();
  expect(await (await page.request.get('/api/auth/me')).json()).toMatchObject({
    ...saved,
    callsign: 'Андрій 2',
  });
  expect(readDatabase('preferences', uid)).toEqual([
    { preferred_world: 'terminal', studied_count: 12, mastered_count: 7 },
  ]);
  await expect(page.getByTestId('world-card-terminal')).toHaveAttribute('aria-pressed', 'true');
});
