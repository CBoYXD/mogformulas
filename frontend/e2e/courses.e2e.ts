import { expect, test, type Page } from '@playwright/test';
import { assertFits } from './accounts';

const half = '/#courses/alg-trig-adv/lesson/half/';
const integral = '/#courses/alg-integ/lesson/linear-int/';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const choose = (page: Page, text: string) =>
  page
    .locator('.cr-option')
    .filter({ has: page.locator('annotation').filter({ hasText: text }) })
    .click();

test('half angles use the original quadrant and the phone keeps its direct link', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(half + 'explain');
  const plot = page.getByRole('img', { name: /Одиничне коло/ });
  const values = page.locator('.cr-lab .cr-readout').last().locator('dd');
  await expect(plot).toHaveAttribute('aria-label', /α\/2 дорівнює 120°/);
  await expect(values).toHaveText(['120°', '−0,5', '0,866']);
  await button(page, '60°').click();
  await expect(values).toHaveText(['30°', '0,866', '0,5']);
  await button(page, '420°').click();
  await expect(page.getByRole('slider', { name: 'Кут α' })).toHaveValue('420');
  await expect(plot).toHaveAttribute('aria-label', /α\/2 дорівнює 210°/);
  await expect(values).toHaveText(['210°', '−0,866', '−0,5']);
  await expect(page.locator('.cr-tip')).toContainText('чвертю');
  await button(page, 'Коротко').click();
  await expect(page.locator('.cr-steps li')).toHaveCount(0);
  await button(page, 'Докладно').click();
  expect(await page.locator('.cr-steps li').count()).toBeGreaterThan(1);
  await assertFits(page);
  await button(page, 'Розібрати приклад').click();
  await expect(page).toHaveURL(/lesson\/half\/example$/);
  await expect(page.locator('.cr-steps li')).toHaveCount(1);
  await button(page, 'Розкрити всі').click();
  await expect(page.locator('.cr-steps li')).toHaveCount(3);
  await assertFits(page);
  await page.goBack();
  await expect(button(page, 'Пояснення')).toHaveAttribute('aria-current', 'page');
  await page.goForward();
  await expect(button(page, 'Приклад')).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(button(page, 'Приклад')).toHaveAttribute('aria-current', 'page');
});

test('term-by-term integration checks the derivative and preserves a completed lesson in another tab', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const other = await context.newPage();
  await other.goto(half + 'explain');
  await expect(other.locator('.cr-lab')).toBeVisible();
  await page.goto(integral + 'example');
  const steps = page.locator('.cr-steps li');
  await expect(steps).toHaveCount(1);
  await page.getByRole('button', { name: /Наступний крок · 2\/3/ }).click();
  await expect(steps).toHaveCount(2);
  await button(page, 'Розкрити всі').click();
  await expect(steps.last().locator('annotation').first()).toHaveText(/3x\^2\+2\\cos x-4/);
  await page.locator('.cr-exercise > summary').click();
  const field = page.getByLabel('Ваша первісна F(x)');
  const compare = button(page, 'Перевірити похідною');
  await field.fill('2x^3+3sin(x)-4+C');
  await compare.click();
  await expect(page.getByRole('heading', { name: /Знайдено розбіжність/ })).toBeVisible();
  await field.fill('2x^3+3sin(x)-4x+C');
  await compare.click();
  await expect(page.getByRole('heading', { name: /Збіг у тестових точках/ })).toBeVisible();
  await assertFits(page);
  await button(page, 'Перевірити себе').click();
  await button(page, 'Підказка').click();
  await choose(page, '\\int x^2\\,dx-5\\int e^x\\,dx');
  await button(page, 'Далі').click();
  await choose(page, 'x^4+\\sin x+2x+C');
  await expect(page.locator('.cr-summary')).toContainText('із першої спроби — 1 з 2');
  const capture = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('mogformulas.courses.v1') || '{}').reviews?.[
          'alg-integ/linear-int'
        ],
    );
  await expect.poll(capture).toMatchObject({ passes: 0 });
  const saved = await capture();
  expect(saved).toMatchObject({
    passes: 0,
    completed: expect.any(Number),
    due: expect.any(Number),
  });
  expect(saved.due - saved.completed).toBe(6 * 60 * 60 * 1000);
  await button(other, 'Приклад').click();
  await expect(other).toHaveURL(/lesson\/half\/example$/);
  await expect
    .poll(() =>
      other.evaluate(() => JSON.parse(localStorage.getItem('mogformulas.courses.v1') || '{}').last),
    )
    .toMatchObject({ lessonId: 'half', section: 'example' });
  expect(await capture(), 'opening a second lesson keeps the first completion').toEqual(saved);
  await page.reload();
  await expect(page.locator('.cr-tag').filter({ hasText: 'Урок ' })).toContainText('Пройдено');
  await other.close();
});
