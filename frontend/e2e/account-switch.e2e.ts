import { expect, test } from '@playwright/test';
import { account, authenticate, signOut } from './accounts';

test('changing the signed-in player in a second tab hides private notes and closes the old session', async ({
  context,
  page,
}) => {
  const passport = '/#progress/memory/m-trig-a8';
  await page.goto(passport);
  const first = account('Ярина');
  await authenticate(page, first);
  const note = 'Моя асоціація у першій вкладці';
  const field = page.getByLabel('Моя асоціація');
  await field.fill(note);
  await page.getByRole('button', { name: 'Зберегти асоціацію' }).click();
  await expect(page.getByRole('button', { name: 'Збережено' })).toBeVisible();
  const other = await context.newPage();
  await other.goto('/#progress/profile');
  await expect(other.getByRole('heading', { name: first.callsign })).toBeVisible();
  await signOut(other);
  const second = account('Вероніка');
  await authenticate(other, second);
  await expect(other.getByRole('heading', { name: second.callsign })).toBeVisible();
  await expect(field, 'old profile must stop displaying private notes').toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Профіль змінився в іншій вкладці' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Оновити сторінку' }).click();
  await expect(page).toHaveURL(/#progress\/memory\/m-trig-a8$/);
  await expect(field).toHaveValue('');
  await signOut(page);
  await authenticate(page, first, 'login');
  await expect(field).toHaveValue(note);
});
