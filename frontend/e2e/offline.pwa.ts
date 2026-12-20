import { expect, test } from '@playwright/test';
import { account, authenticate, assertFits } from './accounts';

test('the installed PWA opens unvisited lessons and saves progress offline without caching the API', async ({
  page,
  context,
  baseURL,
}) => {
  const external = new Set<string>();
  context.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol.startsWith('http') && url.origin !== baseURL) external.add(url.origin);
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/#progress');
  const uid = await authenticate(page, account('Ілля'));
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 25_000 }).toBe(true);
  const cachedPaths = () => page.evaluate(async () => {
    const groups = await Promise.all((await caches.keys()).map(async (key) => (await caches.open(key)).keys()));
    return groups.flat().map((entry) => new URL(entry.url).pathname);
  });
  const paths = await cachedPaths();
  expect(paths).toContain('/index.html');
  expect(paths.some((path) => path.endsWith('.woff2'))).toBe(true);
  await context.setOffline(true);
  try {
    expect(await page.evaluate(() => fetch('/api/health').then(() => true, () => false))).toBe(false);
    await page.goto('/#courses/alg-trig-adv/lesson/double-cos/check');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const choices = page.locator('.cr-quiz .cr-option');
    await expect(choices).toHaveCount(3);
    await choices.filter({has: page.locator('annotation').filter({hasText: '1-2\\cos^2\\alpha'})}).click();
    await expect(page.locator('.cr-feedback')).toHaveAttribute('data-ok', 'false');
    await page.goto('/#progress/memory/m-trig-a9');
    const field = page.getByLabel('Моя асоціація');
    const note = 'Без інтернету повторюю знак між доданками';
    await field.fill(note);
    await page.getByRole('button', {name: 'Зберегти асоціацію'}).click();
    await expect(page.getByRole('button', {name: 'Збережено'})).toBeVisible();
    await page.reload();
    await expect(field).toHaveValue(note);
    await assertFits(page);
    await page.goto('/#progress');
    await expect(page.getByText(/Помилок 1 з 1/)).toBeVisible();
    await assertFits(page);
  } finally {
    await context.setOffline(false);
  }
  expect((await (await page.request.get('/api/auth/me')).json()).uid).toBe(uid);
  await page.reload();
  await expect(page.getByText(/Помилок 1 з 1/)).toBeVisible();
  expect((await cachedPaths()).filter((path) => /^\/(api|ws)\//.test(path))).toEqual([]);
  expect([...external]).toEqual([]);
});
