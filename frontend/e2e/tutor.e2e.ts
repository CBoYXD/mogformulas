import { test, expect } from '@playwright/test';
import { account, authenticate } from './accounts';

test('personal tutor sends the selected identity only on request and keeps the note private', async ({
  page,
}) => {
  await page.goto('/#progress/memory/m-trig-a8');
  await authenticate(page, account('Остап'));
  const note = 'Приватний запис про два квадрати';
  await page.getByLabel('Моя асоціація').fill(note);
  await page.getByRole('button', { name: 'Зберегти асоціацію' }).click();
  const asks: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/assistant/ask')) asks.push(request.postData() ?? '');
  });
  await page.getByRole('button', { name: 'Запитати ШІ' }).click();
  const dialog = page.getByRole('dialog');
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  await button('ШІ-репетитор').click();
  await dialog.getByLabel('Провайдер').selectOption('ollama');
  const connected = page.waitForResponse('**/api/assistant/connect');
  await button('Перевірити підключення').click();
  const response = await connected;
  expect(response.status()).toBe(200);
  const { ticket } = await response.json();
  expect(ticket).toBeTruthy();
  await expect(dialog.getByRole('combobox', { name: 'Модель' })).toHaveValue('training-model');
  await button('Застосувати й перейти до чату').click();
  await expect(dialog.getByLabel('Запитання репетитору')).toHaveValue(/дві короткі мнемоніки/);
  await expect(dialog.getByLabel('Спосіб допомоги')).toHaveValue('memory');
  expect(asks).toEqual([]);
  const reply = page.waitForResponse('**/api/assistant/ask');
  await button('Надіслати').click();
  expect((await reply).status()).toBe(200);
  expect(asks).toHaveLength(1);
  expect(asks[0]).not.toContain(note);
  expect(JSON.parse(asks[0]!)).toMatchObject({
    mode: 'memory',
    context: expect.stringMatching(/Косинус подвійного кута/),
    question: expect.stringMatching(/дві короткі мнемоніки/),
    history: [],
  });
  const answer = 'Спочатку квадрат косинуса, потім мінус і квадрат синуса.';
  await expect(dialog).toContainText(answer);
  const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(storage).not.toContain(ticket);
  expect(storage).not.toContain(answer);
  await button('Налаштування ШІ').click();
  const deleted = page.waitForResponse('**/api/assistant/session');
  await button('Від’єднати').click();
  expect((await deleted).status()).toBe(204);
  await expect(dialog.getByLabel('Провайдер')).toBeVisible();
});
