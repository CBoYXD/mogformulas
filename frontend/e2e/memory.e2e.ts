import { test, expect, type Page } from '@playwright/test';
import { account, authenticate, assertFits, signOut } from './accounts';

const atlas = '/#progress/memory';
const card = 'm-trig-a8';
const path = atlas + '/' + card;
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const day = 86_400_000;
const start = new Date('2026-05-06T12:00:00Z').valueOf();

async function capture(page: Page, id: string) {
  await assertFits(page);
  if (process.env.MOG_PREVIEW) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: process.env.MOG_PREVIEW + '/memory-' + id + '.png' });
  }
}

async function solve(page: Page) {
  await expect(page).toHaveURL(/#games\/builder\/m-trig-a8$/);
  await expect(page.locator('.pp-tile')).toHaveCount(7);
  for (const symbol of ['\\cos 2\\alpha', '=', '\\cos^2\\alpha', '-', '\\sin^2\\alpha']) {
    const tiles = page.locator('button.pp-tile:enabled');
    const i = await tiles.evaluateAll(
      (items, part) =>
        items.findIndex((el) => el.getAttribute('aria-label')?.split(' · ')[1] === part),
      symbol,
    );
    expect(i, 'complete unassisted identity').toBeGreaterThanOrEqual(0);
    await tiles.nth(i).click();
  }
  await button(page, 'Перевірити').click();
  await expect(page.locator('.pp-feedback')).toHaveAttribute('data-result', 'hit');
  await button(page, 'До результату').click();
  await expect(page.locator('.pp-total')).toHaveText('1 / 1');
  await page.goto(path);
  await expect(page.locator('.mem-certificate')).toBeVisible();
  await page.reload();
}

test('independent assembly certifies one week, then one month, in the saved passport', async ({
  page,
}) => {
  await page.clock.setFixedTime(start);
  await page.goto(atlas);
  await expect(page.locator('.mem-cells button')).toHaveCount(616);
  await capture(page, 'overview');
  await page.setViewportSize({ width: 320, height: 740 });
  await capture(page, 'mobile');
  await page.getByLabel('Знайти формулу').fill('Косинус подвійного');
  await page.locator('[data-card-id="m-trig-a8"]').click();
  await expect(page.locator('.mem-tier')).toHaveText('Незнайома');
  await capture(page, 'passport');
  await button(page, 'Конструктор').click();
  await solve(page);
  await expect(page.locator('.mem-tier')).toHaveText('Експерт');
  await button(page, 'До карти знань').click();
  await expect(page.locator('[data-card-id="m-trig-a8"]')).toHaveAttribute('data-stage', '3');
  await button(page, 'Довготривала пам’ять').click();
  await expect(button(page, 'Заплановано')).toBeDisabled();

  for (const [days, rank] of [
    [7, 'Майстер'],
    [30, 'Легенда'],
  ] as const) {
    // Only the learner's clock changes. Real UI, exercise, stores and account code stay intact.
    await page.clock.setFixedTime(start + days * day);
    await page.reload();
    await button(page, 'Довготривала пам’ять').click();
    await button(page, 'Перевірити себе').click();
    await solve(page);
    await expect(page.locator('.mem-tier')).toHaveText(rank);
    await button(page, 'До карти знань').click();
  }
  await expect(page.locator('.mem-legend')).toHaveText(/1\s*з 616 · Легенда/);
  await button(page, 'Довготривала пам’ять').click();
  await expect(page.locator('.mem-score')).toHaveText([
    /1\s*із 1 перевірених/,
    /1\s*із 1 перевірених/,
  ]);
  await capture(page, 'delayed');
  await button(page, 'Рекорди за темами').click();
  await expect(page.locator('.mem-records article')).toHaveCount(39);
  await capture(page, 'records');
});

test('personal mnemonic survives reload and is private to the selected account', async ({
  page,
}) => {
  await page.goto(path);
  const first = account('Марта');
  const uid = await authenticate(page, first);
  const input = page.getByLabel('Моя асоціація');
  const note = 'Косинус іде першим, між квадратами — мінус.';
  await input.fill(note);
  await button(page, 'Зберегти асоціацію').click();
  await expect(button(page, 'Збережено')).toBeVisible();
  await page.reload();
  await expect(input).toHaveValue(note);
  await capture(page, 'note');
  await button(page, 'Запитати ШІ').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText(note);
  await page.keyboard.press('Escape');
  await signOut(page);
  await authenticate(page, account('Микола'));
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue('');
  await signOut(page);
  await authenticate(page, first, 'login');
  await expect(input).toHaveValue(note);
  await page.evaluate((key) => localStorage.removeItem(key), 'mogformulas.mnemonics.v1.' + uid);
  await page.reload();
  await expect(input).toHaveValue(note);
});

test('unlocked cards, showcase, styling and offline PNG stay with their owner', async ({
  page,
}) => {
  await page.goto(path);
  const student = account('Соломія');
  await authenticate(page, student);
  await button(page, 'Конструктор').click();
  await solve(page);
  await button(page, 'Колекція').click();
  const earned = page.locator('[data-edition="m-trig-a8"]');
  await expect(earned).toHaveAttribute('data-stage', '3');
  await expect(earned).toContainText('Експерт');
  await expect(earned.locator('annotation').first()).toBeAttached();
  await earned.getByRole('button', { name: /На вітрину/ }).click();
  await expect(page.locator('.al-favorite')).toHaveCount(1);
  await capture(page, 'collection');
  await button(page, 'Фізика').click();
  await expect(earned).toHaveCount(0);
  await button(page, 'Математика').click();
  await page.getByLabel('Лише відкриті').check();
  await expect(page.locator('.al-edition')).toHaveCount(1);
  await button(page, 'Артефакти та відзнаки').click();
  await expect(page.locator('.al-relic')).toHaveCount(4);
  await expect(page.getByRole('progressbar', { name: 'Тотожність Ейлера' })).toHaveAttribute(
    'value',
    '1',
  );
  await expect(page.locator('.al-award[data-locked=true]')).toHaveCount(4);
  await capture(page, 'artifacts');

  await button(page, 'Мій профіль').click();
  await button(page, 'Лис').click();
  await button(page, 'Спектр').click();
  await expect(button(page, 'Лавр')).toBeDisabled();
  await page.getByLabel('Титул').selectOption('cartographer');
  await button(page, 'Малахіт').click();
  await button(page, 'Термінал').click();
  await button(page, 'Скло').click();
  await page.getByLabel('Анімація карток і нагород').uncheck();
  await page.reload();

  for (const label of ['Лис', 'Спектр', 'Малахіт', 'Термінал', 'Скло'])
    await expect(button(page, label)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mf-person')).toContainText('Картограф знань');
  await expect(page.locator('.al-favorite')).toContainText('Косинус подвійного кута');
  await expect(
    page.getByRole('button', { name: 'Відкрити профіль гравця' }).locator('.mf-avatar'),
  ).toHaveAttribute('data-border', 'prism');
  await expect(page.getByLabel('Анімація карток і нагород')).not.toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  await expect(page.locator('.mf-preview [data-formula-segment]').first()).toHaveCSS(
    'color',
    'rgb(133, 248, 180)',
  );
  await capture(page, 'identity');

  const pending = page.waitForEvent('download');
  await button(page, 'Завантажити PNG').click();
  const download = await pending;
  const stream = await download.createReadStream();
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(part);
  const png = Buffer.concat(parts);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 720]);
  expect(png.length).toBeGreaterThan(20000);
  if (process.env.MOG_PREVIEW) await download.saveAs(process.env.MOG_PREVIEW + '/profile.png');

  await page.setViewportSize({ width: 320, height: 730 });
  await button(page, 'Світлий').click();
  for (const name of ['Зошит', 'Крейда', 'Термінал', 'Підручник']) {
    await button(page, name).click();
    await assertFits(page);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, 'profile-mobile');
  await button(page, 'Колекція').click();
  await expect(page.locator('.al-favorite')).toHaveCount(1);
  await expect(page.locator('.al-view .al-favorite')).toBeVisible();
  await capture(page, 'collection-mobile');
  await signOut(page);
  await authenticate(page, account('Василь'));
  await expect(page.locator('.al-view')).toBeVisible();
  await expect(page.locator('.al-favorite')).toHaveCount(0);
  await expect(page.locator('.al-caption')).toContainText('0 з 616');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber');
  await signOut(page);
  await authenticate(page, student, 'login');
  await expect(page.locator('.al-favorite')).toHaveCount(1);
  await page.getByRole('button', { name: /Прибрати · Косинус подвійного/ }).click();
  await page.reload();
  await expect(page.locator('.al-view')).toBeVisible();
  await expect(page.locator('.al-favorite')).toHaveCount(0);
  await page.getByRole('button', { name: 'Відкрити профіль гравця' }).click();
  await button(page, 'Оформлення та вітрина').click();
  await expect(page).toHaveURL(/#progress\/profile$/);
});

test('phone atlas exposes the first row and keeps filtering when returning from a card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(atlas);
  const cells = page.locator('.mem-cells button');
  await expect(cells).toHaveCount(616);
  await expect(cells.first()).toBeInViewport({ ratio: 0.98 });
  await button(page, 'Показати назви формул').click();
  await expect(cells.first()).toContainText(/[а-яіїє]/i);
  await button(page, 'Показати клітинки').click();
  const level = page.getByLabel('Рівень майстерності');
  const query = page.getByLabel('Знайти формулу');
  await level.selectOption('0');
  await query.fill('Косинус подвійного');
  const target = page.locator('[data-card-id="m-trig-a8"]');
  await expect(target).toContainText('Косинус подвійного');
  await page.locator('.mem-topic button').first().click();
  const selection = await page.getByLabel('Тема карти').inputValue();
  expect(selection).toBeTruthy();
  await target.click();
  await button(page, 'До карти знань').click();
  await expect(query).toHaveValue('Косинус подвійного');
  await expect(level).toHaveValue('0');
  await expect(page.getByLabel('Тема карти')).toHaveValue(selection);
  await level.selectOption('5');
  await expect(cells).toHaveCount(0);
  await button(page, 'Скинути фільтри').click();
  await expect(cells).toHaveCount(616);
  await assertFits(page);
});

test('passport views survive reload and IndexedDB recovery without awarding mastery', async ({
  page,
}) => {
  await page.goto(path);
  const views = page.locator('dl div').filter({ hasText: 'Переглядів' }).locator('dd');
  await expect(views).toHaveText('1');
  await page.reload();
  await expect(views).toHaveText('2');
  await page.evaluate(() => localStorage.removeItem('mogformulas.views.v1'));
  await page.reload();
  await expect(views).toHaveText('3');
  await expect(page.locator('.mem-tier')).toHaveText('Незнайома');
  await expect(page.locator('dl div').filter({ hasText: 'Відповідей' }).locator('dd')).toHaveText(
    '0',
  );
  await authenticate(page, account('Роман'));
  await expect(views).toHaveText('1');
  await signOut(page);
  await expect(views).toHaveText('4');
});
