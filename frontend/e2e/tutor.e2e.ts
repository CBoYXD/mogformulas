import { test, expect } from '@playwright/test';
import { account, authenticate } from './accounts';

test('assistant checks steps locally, exposes only cloud providers and keeps personal notes private', async ({
  page,
}) => {
  await page.goto('/#progress/memory/m-trig-a8');
  await authenticate(page, account('Остап'));
  const note = 'Приватний запис про два квадрати';
  await page.getByLabel('Моя асоціація').fill(note);
  await page.getByRole('button', { name: 'Зберегти асоціацію' }).click();
  await expect(page.getByRole('button', { name: 'Збережено' })).toBeVisible();

  const asks: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/assistant/ask')) asks.push(request.postData() ?? '');
  });

  await page.getByRole('button', { name: 'Запитати ШІ' }).click();
  const dialog = page.getByRole('dialog');
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText(note);

  const tabs = dialog.getByRole('group', { name: 'Інструменти помічника' }).getByRole('button');
  await expect(tabs).toHaveCount(2);
  await expect(button('Перевірка')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('ШІ-репетитор')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Чернетка|Довідка/ })).toHaveCount(0);

  // Local step verification works without any AI provider or external API key.
  await button('Перевірити у точках').click();
  await expect(dialog.getByRole('heading', { name: /Знайдено розбіжність при x =/ })).toBeVisible();
  await dialog.getByLabel('Права частина').fill('2*cos(x)^2-1');
  await button('Перевірити у точках').click();
  await expect(dialog.getByRole('heading', { name: /Збіг у тестових точках/ })).toBeVisible();

  await button('Добуток').click();
  await button('Перевірити у точках').click();
  await expect(dialog.getByRole('heading', { name: /Збіг у тестових точках/ })).toBeVisible();

  // Cloud AI tutor settings query local availability and offer only OpenAI, Claude, and Gemini.
  const avail = page.waitForResponse((r) => r.url().endsWith('/api/assistant/availability'));
  await button('ШІ-репетитор').click();
  const availResponse = await avail;
  expect(availResponse.status()).toBe(200);
  expect(await availResponse.json()).toMatchObject({ personal: true });

  await expect(button('Gemini')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('OpenAI')).toBeVisible();
  await expect(button('Claude')).toBeVisible();
  await expect(dialog.getByText(/ollama/i)).toHaveCount(0);

  await button('OpenAI').click();
  await expect(button('OpenAI')).toHaveAttribute('aria-pressed', 'true');
  const keyInput = dialog.getByPlaceholder('API-ключ OpenAI');
  await expect(keyInput).toHaveAttribute('type', 'password');
  await keyInput.fill('short');
  await expect(button('Підключити')).toBeDisabled();

  await button('Claude').click();
  const claudeInput = dialog.getByPlaceholder('API-ключ Claude');
  await claudeInput.fill('sk-ant-placeholder-key');
  await expect(button('Підключити')).toBeEnabled();
  await button('Показати ключ').click();
  await expect(claudeInput).toHaveAttribute('type', 'text');
  await button('Сховати ключ').click();
  await expect(claudeInput).toHaveAttribute('type', 'password');

  expect(asks).toEqual([]);
  await expect(dialog).not.toContainText(note);

  // Server schema rejects the removed ollama provider and short keys before any outbound call.
  const rejected = await page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json', 'X-Mog-Tutor': '1' };
    const ollama = await fetch('/api/assistant/connect', {
      method: 'POST',
      headers,
      body: JSON.stringify({ provider: 'ollama', key: '12345678' }),
    });
    const shortKey = await fetch('/api/assistant/connect', {
      method: 'POST',
      headers,
      body: JSON.stringify({ provider: 'openai', key: 'short' }),
    });
    return { ollama: ollama.status, shortKey: shortKey.status };
  });
  expect(rejected).toEqual({ ollama: 400, shortKey: 400 });

  await button('Закрити помічника').click();
  await expect(dialog).toHaveCount(0);
});
