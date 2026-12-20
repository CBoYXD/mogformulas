import { expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const account = (callsign: string) => ({
  username: 'e2e_' + randomUUID().slice(0, 16),
  password: randomUUID(),
  callsign,
});

export async function authenticate(
  page: Page,
  player: ReturnType<typeof account>,
  mode: 'register' | 'login' = 'register',
) {
  await page.getByRole('button', { name: 'Увійти', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  if (mode === 'register') {
    await dialog.getByRole('button', { name: /Немає акаунта/ }).click();
    await dialog.getByLabel(/Позивний/).fill(player.callsign);
  }
  await dialog.getByLabel('Логін').fill(player.username);
  await dialog.getByLabel('Пароль').fill(player.password);
  const completed = page.waitForResponse((r) => r.url().endsWith('/api/auth/' + mode));
  await dialog
    .getByRole('button', { name: mode === 'register' ? 'Зареєструватися' : 'Увійти', exact: true })
    .click();
  const response = await completed;
  expect(response.status()).toBe(mode === 'register' ? 201 : 200);
  await expect(dialog).not.toBeVisible();
  const { uid } = (await response.json()) as { uid: string };
  expect((await page.request.get('/api/auth/me')).ok()).toBe(true);
  return uid;
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Відкрити профіль гравця' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Увійти', exact: true }).first()).toBeVisible();
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
}

export function readDatabase(
  query: 'minute' | 'duel' | 'profile' | 'offline' | 'preferences',
  ...parameters: string[]
) {
  return JSON.parse(
    execFileSync(process.env.E2E_PYTHON!, ['../api/tests/browser_db.py', query, ...parameters], {
      encoding: 'utf-8',
    }),
  ) as Record<string, unknown>[];
}

export async function assertFits(page: Page) {
  await expect(page.locator('.katex-error:visible')).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1);
}
