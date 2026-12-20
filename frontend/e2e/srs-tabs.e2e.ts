import { test, expect, type Page } from '@playwright/test';

const lesson = '/#courses/alg-trig-adv/lesson/double-cos/check';
const passport = '/#progress/memory/m-trig-a9';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const value = (p: Page, name: string) =>
  p.locator('.mem-numbers > div').filter({ hasText: name }).locator('dd');
const choice = (p: Page, latex: string) =>
  p.locator('.cr-option').filter({ has: p.locator('annotation').filter({ hasText: latex }) });

test('another lesson tab cannot overwrite attempts on the same card or resurrect reset progress', async ({
  context,
  page,
}) => {
  const [left, right] = await Promise.all([context.newPage(), context.newPage()]);
  await Promise.all([page.goto(passport), left.goto(lesson), right.goto(lesson)]);
  await expect(value(page, 'Відповідей')).toHaveText('0');
  await expect(left.locator('.cr-option')).toHaveCount(3);
  await expect(right.locator('.cr-option')).toHaveCount(3);
  await Promise.all([
    choice(left, '1-2\\cos^2\\alpha').click(),
    choice(right, '2\\cos^2\\alpha-1').click(),
  ]);
  await expect(left.locator('.cr-feedback')).toHaveAttribute('data-ok', 'false');
  await expect(right.locator('.cr-feedback')).toHaveAttribute('data-ok', 'true');
  await expect
    .poll(
      () =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('formularium_srs_v1') || '{}')['m-trig-a9'],
        ),
      {
        message: 'each tab contributes one attempt to the same saved record',
      },
    )
    .toMatchObject({ correctCount: 1, wrongCount: 1 });
  await expect(
    value(page, 'Відповідей'),
    'simultaneous answers reach the open passport',
  ).toHaveText('2');
  await expect(value(page, 'Помилок')).toHaveText('1');
  await page.reload();
  await expect(value(page, 'Відповідей')).toHaveText('2');
  await button(left, 'Відкрити профіль гравця').click();
  await button(left, 'Скинути локальний прогрес').click();
  await button(left, 'Так, скинути').click();
  await expect(value(page, 'Відповідей')).toHaveText('0');
  await button(right, 'Далі').click();
  await choice(right, '1-2\\sin^2\\alpha').click();
  await expect(right.locator('.cr-feedback')).toHaveAttribute('data-ok', 'true');
  await expect(value(page, 'Відповідей')).toHaveText('1');
  await page.evaluate(() => localStorage.removeItem('formularium_srs_v1'));
  await page.reload();
  await expect(value(page, 'Відповідей')).toHaveText('1');
  await expect(value(page, 'Помилок')).toHaveText('0');
});
