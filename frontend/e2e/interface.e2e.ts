import { expect, test, type Page } from '@playwright/test';
import { assertFits } from './accounts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const lesson = '/#courses/alg-trig-adv/lesson/double-cos/';

test('the rail moves just one highlight and respects the motion preference', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#courses');
  await expect(page.getByRole('searchbox')).toBeVisible();
  const current = page.locator('.rail-nav [aria-current=page]');
  // Observe the commit, so checking a short animation does not depend on browser speed.
  const choose = (name: string) =>
    button(page, name).evaluate(
      (link) =>
        new Promise<boolean>((resolve) => {
          const observer = new MutationObserver(() => {
            if (!link.hasAttribute('aria-current')) return;
            observer.disconnect();
            resolve(Boolean(link.querySelector('.nav-marker')?.getAnimations().length));
          });
          observer.observe(link, { attributes: true, attributeFilter: ['aria-current'] });
          (link as HTMLButtonElement).click();
        }),
    );

  expect(await choose('Друзі')).toBe(true);
  expect(await choose('Грати')).toBe(true);
  expect(await choose('Друзі')).toBe(true);
  await expect(current).toHaveText('Друзі');
  await expect(page).toHaveURL(/#friends$/);
  expect(await current.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
  await expect(current.locator('.nav-marker')).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await choose('Курси')).toBe(false);
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(current).toHaveText('Курси');
});

test('phone catalog remembers the search, grade, layout and focus when returning from a formula', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#courses');
  const query = page.getByRole('searchbox');
  await expect(query).toBeVisible();
  await page.keyboard.press('/');
  await expect(query).toBeFocused();
  await query.fill('cos 2α');
  await button(page, 'Математика').click();
  const grade = page.getByRole('combobox', { name: 'Клас', exact: true });
  await grade.selectOption('9');
  await expect(page.getByText('За цим запитом курсів не знайдено.')).toBeVisible();
  await grade.selectOption('10');
  await button(page, 'Список').click();
  const card = page.getByTestId('course-alg-trig-adv');
  await card.click();
  await expect(page).toHaveURL(/double-cos\/formulas\/m-trig-a8$/);
  await button(page, 'Усі курси').click();
  await expect(card).toBeFocused();
  await expect(query).toHaveValue('cos 2α');
  await expect(grade).toHaveValue('10');
  await expect(button(page, 'Список')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Математика')).toHaveAttribute('aria-pressed', 'true');
  await card.click();
  await page.goBack();
  await expect(card).toBeFocused();
  await button(page, 'Очистити пошук').click();
  await expect(query).toHaveValue('');
  await expect(query).toBeFocused();
  await assertFits(page);
});

test('manual playback works with reduced motion, pauses and yields to direct manipulation', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(lesson + 'explain');
  const slider = page.getByRole('slider', { name: 'Кут α' });
  const play = button(page, 'Відтворити · Кут α');
  await expect(slider).toHaveValue('30');
  await expect(page.locator('.cr-lab')).toBeVisible();
  expect(await page.locator('.cr-lab').evaluate((n) => n.getBoundingClientRect().y)).toBeLessThan(
    await page.locator('.cr-steps').evaluate((n) => n.getBoundingClientRect().y),
  );
  await play.click();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(35);
  await button(page, 'Призупинити · Кут α').click();
  const paused = Number(await slider.inputValue());
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue(String(paused + 1));
  await play.click();
  await button(page, '90°').click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await expect(slider).toHaveValue('90');
  await expect(
    page.getByRole('img', { name: /Графіки cos α і cos 2α для кута 90°/ }),
  ).toBeVisible();
  await expect(page.locator('.cr-lab .cr-readout').last().locator('dd')).toHaveText([
    '180°',
    '−1',
    '0',
  ]);
  await assertFits(page);
});

test('a quiz shortcut is ignored in a dialog and the recorded answer reaches the week chart', async ({
  page,
}) => {
  await page.goto(lesson + 'check');
  const answer = page
    .locator('.cr-option')
    .filter({ has: page.locator('annotation').filter({ hasText: '2\\cos^2\\alpha-1' }) });
  const key = await answer.getAttribute('aria-keyshortcuts');
  expect(key).toMatch(/^[1-3]$/);
  await button(page, 'Увійти').click();
  await page.getByRole('dialog').getByLabel('Логін').fill('1');
  await page.keyboard.press(key!);
  await expect(page.locator('.cr-feedback')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press(key!);
  await expect(answer).toHaveAttribute('data-state', 'right');
  await button(page, 'Прогрес').click();
  const days = page.getByRole('group', { name: 'Відповіді за днями' }).getByRole('button');
  await expect(days).toHaveCount(7);
  const values = page.locator('.review-legend strong');
  await expect(values).toHaveText(['1', '0']);
  await days.first().click();
  await expect(days.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(values).toHaveText(['0', '0']);
  await days.last().focus();
  await expect(values).toHaveText(['1', '0']);
});

test('chosen duel format survives navigation to bots and back on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/#duels');
  const blitz = page.getByTestId('duel-format-blitz');
  await blitz.click();
  await page.getByTestId('duel-page-unranked').click();
  await expect(page.getByTestId('bot-card-maksym')).toBeVisible();
  await expect(blitz).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('play-bot-btn')).toContainText('Бліц');
  await page.getByTestId('duel-format-battle').click();
  await button(page, 'Назад до «Грати»').click();
  await expect(page.getByTestId('duel-format-battle')).toHaveAttribute('aria-pressed', 'true');
  await assertFits(page);
});

test('the reference card count matches the selected grade and slash also focuses reference search', async ({
  page,
}) => {
  await page.setViewportSize({ width: 980, height: 800 });
  await page.goto('/#curriculum');
  await button(page, '7 кл').click();
  const topic = page.getByRole('button', { name: /^Обрати тему / }).first();
  const count = Number((await topic.innerText()).match(/· (\d+) формул/)?.[1]);
  expect(count).toBeGreaterThan(0);
  await button(page, 'Довідник і картки').first().click();
  await expect(page.getByRole('dialog')).toContainText('· ' + count + ' формул');
  await page.keyboard.press('Escape');
  await button(page, 'Усі').last().click();
  await page.keyboard.press('/');
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('cos 2α');
  await expect(page.getByRole('heading', { name: /Знайдено формул: [1-9]/ })).toBeVisible();
  await assertFits(page);
});

test('featured lessons follow the subject and class, including the second phone slide', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#courses');
  await button(page, 'Фізика').click();
  await page.getByLabel('Клас', { exact: true }).selectOption('11');
  const featured = page.getByRole('region', { name: 'Вибрані уроки' });
  await expect(featured.locator('strong')).toHaveText([
    'Відбивання і заломлення',
    'Коливальний контур і хвилі',
  ]);
  const second = button(page, 'Показати урок · Електромагнетизм');
  await second.click();
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  const wave = featured.getByRole('button', { name: /Коливальний контур і хвилі/ });
  await expect(wave).toBeInViewport({ ratio: 0.94 });
  await wave.click();
  await expect(page).toHaveURL(/#courses\/phy-emw\/lesson\/circuit-wave\/explain$/);
  await expect(button(page, 'Відтворити · Частка циклу')).toBeVisible();
  await assertFits(page);
});

test('the memory map previews a formula and restores the last cell and scroll position', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/#progress/memory');
  const group = page
    .getByRole('toolbar')
    .filter({ has: page.locator('[data-card-id="m-trig-a8"]') });
  await group.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const cells = group.getByRole('button');
  const target = page.locator('[data-card-id="m-trig-a8"]');
  const preview = page.getByRole('tooltip');
  await target.hover();
  await expect(preview).toBeInViewport({ ratio: 0.98 });
  await expect(preview).toContainText('Косинус подвійного кута');
  await expect(preview.locator('annotation').first()).toContainText('\\cos');
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await page.mouse.move(0, 0);
  await cells.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(cells.nth(1)).toBeFocused();
  await expect(preview).toBeVisible();
  await page.keyboard.press('End');
  const last = cells.last();
  await expect(last).toBeFocused();
  const before = await last.evaluate((el) => el.getBoundingClientRect().y);
  await last.press('Enter');
  await button(page, 'До карти знань').click();
  await expect(last).toBeFocused();
  await expect
    .poll(async () =>
      Math.abs((await last.evaluate((el) => el.getBoundingClientRect().y)) - before),
    )
    .toBeLessThan(2);
  await assertFits(page);
});

test('reference models stay interactive and paused when the graphics context is lost', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/?model=wave#curriculum');
  const stage = page.locator('.model-view canvas');
  await expect(stage).toHaveAttribute('aria-label', /Графік функції/);
  await button(page, 'Розгорнути модель').click();
  await button(page, '0,5×').click();
  await stage.dispatchEvent('webglcontextlost');
  await expect(stage).toHaveAttribute('data-renderer', '2d');
  await expect(button(page, 'Продовжити анімацію')).toBeVisible();
  await expect(button(page, '0,5×')).toHaveAttribute('aria-pressed', 'true');
  for (const title of ['Графік функції', 'Стрічка Мебіуса', 'Маятник Ньютона']) {
    await button(page, title).click();
    await expect(stage).toHaveAttribute('aria-label', new RegExp(title));
    await stage.focus();
    const before = await stage.screenshot();
    await stage.press('ArrowRight');
    await expect.poll(async () => before.equals(await stage.screenshot())).toBe(false);
    await expect(button(page, 'Продовжити анімацію')).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(button(page, 'Розгорнути модель')).toBeFocused();
  await assertFits(page);
});
