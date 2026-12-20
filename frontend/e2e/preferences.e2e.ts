import { expect, test } from '@playwright/test';
import { account, authenticate, readDatabase, signOut } from './accounts';

test('shared device keeps curriculum and profile accent with their owner while sound and theme stay on the device', async ({
  page,
}) => {
  await page.goto('/#curriculum');
  const alice = account('Олена');
  const uid = await authenticate(page, alice);
  const topics = page.getByRole('button', { name: /^Обрати тему / });
  await topics.first().click();
  await expect(page.getByText('Обрано тем: 1')).toBeVisible();
  await page.getByRole('button', { name: 'Вимкнути звук' }).click();
  await page.getByRole('button', { name: 'Увімкнути світлу тему' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.goto('/#progress/profile');
  await page.getByRole('button', { name: 'Малахіт', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await signOut(page);
  const updated = page.waitForResponse((r) => r.url().endsWith('/api/users/me'));
  const other = await authenticate(page, account('Ярослав'));
  expect((await updated).ok()).toBe(true);
  expect(readDatabase('preferences', other)).toEqual([
    { preferred_world: 'classic', studied_count: 0, mastered_count: 0 },
  ]);
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Увімкнути звук' })).toBeVisible();

  await page.goto('/#curriculum');
  await expect(topics.first()).toHaveAttribute('aria-pressed', 'false');
  await topics.nth(1).click();
  await signOut(page);
  expect(await authenticate(page, alice, 'login')).toBe(uid);
  await page.reload();
  await expect(topics.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(topics.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('signing in on a fresh browser preserves saved learning counts, rejects removed worlds and updates callsign', async ({
  page,
}) => {
  const player = account('Андрій');
  const register = await page.request.post('/api/auth/register', { data: player });
  expect(register.status()).toBe(201);
  const { uid } = await register.json();
  const rejected = await page.request.put('/api/users/me', {
    data: { preferredWorld: 'terminal' },
  });
  expect(rejected.status()).toBe(400);
  const saved = { preferredWorld: 'classic', studiedCount: 12, masteredCount: 7 };
  expect((await page.request.put('/api/users/me', { data: saved })).ok()).toBe(true);
  expect((await page.request.post('/api/auth/logout')).ok()).toBe(true);

  await page.goto('/#duels');
  expect(await authenticate(page, player, 'login')).toBe(uid);
  await expect(page.getByTestId('duel-page-online')).toBeVisible();
  await expect(page.locator('[data-testid^="world-card-"]')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Відкрити профіль гравця' })).toBeVisible();
  expect(await (await page.request.get('/api/auth/me')).json()).toMatchObject(saved);

  await page.getByRole('button', { name: 'Відкрити профіль гравця' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Прогрес прив’язано до акаунта/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Скинути прогрес', exact: true })).toBeVisible();
  await dialog.getByLabel(/Позивний/).fill('Андрій 2');
  await dialog.getByRole('button', { name: 'Зберегти позивний' }).click();
  await expect(dialog.getByText('Позивний збережено.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрити профіль' }).click();

  expect(await (await page.request.get('/api/auth/me')).json()).toMatchObject({
    ...saved,
    callsign: 'Андрій 2',
  });
  expect(readDatabase('preferences', uid)).toEqual([
    { preferred_world: 'classic', studied_count: 12, mastered_count: 7 },
  ]);
});
