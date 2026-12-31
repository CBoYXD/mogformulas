import { test, expect, type Page } from '@playwright/test';
import { account, assertFits, authenticate, signOut } from './accounts';

function tutor(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Помічник' });
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const input = dialog.getByRole('textbox', { name: 'Запитання репетитору' });
  const open = () => page.getByRole('button', { name: 'Помічник', exact: true }).click();
  const replies = dialog.getByRole('log').getByRole('article');
  return { dialog, button, input, open, replies };
}

test('AI setup requires an account and offers a personal key and no calculator', async ({
  page,
}) => {
  await page.goto('/#friends');
  const { dialog, button, open } = tutor(page);
  const availability = page.waitForResponse(
    (r) => r.url().endsWith('/api/assistant/availability') && r.status() === 200,
  );
  await open();
  expect(await (await availability).json()).toMatchObject({ personal: true, saved: [] });
  await expect(button('Увійти в акаунт')).toBeVisible();
  await expect(dialog.getByRole('group', { name: 'Інструменти помічника' })).toHaveCount(0);
  await expect(
    dialog.getByRole('button', { name: /Перевірка|Перевірити у точках|Чернетка|Довідка/ }),
  ).toHaveCount(0);
  await expect(dialog.locator('input[type=password]')).toHaveCount(0);
  await dialog.locator('.tutor-guide > summary').click();
  await expect(dialog.getByText(/Create Key/)).toBeVisible();
  await button('Закрити помічника').click();
  await authenticate(page, account('Саша'));
  await open();
  await expect(button('OpenRouter')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByText(/ollama/i)).toHaveCount(0);
  await button('OpenAI').click();
  await expect(button('OpenAI')).toHaveAttribute('aria-pressed', 'true');
  const key = dialog.getByLabel('API-ключ OpenAI');
  await expect(key).toHaveAttribute('type', 'password');
  await key.fill('short');
  await expect(button('Зберегти й підключити')).toBeDisabled();
  await button('Показати ключ').click();
  await expect(key).toHaveAttribute('type', 'text');
  await button('Claude').click();
  const claude = dialog.getByLabel('API-ключ Claude');
  await expect(claude).toHaveValue('');
  await expect(claude).toHaveAttribute('type', 'password');
  await claude.fill('fixture-claude');
  await expect(button('Зберегти й підключити')).toBeEnabled();
  await button('Показати ключ').click();
  await expect(claude).toHaveAttribute('type', 'text');
  await button('Сховати ключ').click();
  await expect(claude).toHaveAttribute('type', 'password');
  const rejected = await page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json', 'X-Mog-Tutor': '1' };
    const attempt = async (provider: string, credential: string) =>
      (
        await fetch('/api/assistant/connect', {
          method: 'POST',
          headers,
          body: JSON.stringify({ provider, key: credential }),
        })
      ).status;
    return [await attempt('ollama', '12345678'), await attempt('openai', 'short')];
  });
  expect(rejected).toEqual([400, 400]);
  await button('Закрити помічника').click();
  await expect(dialog).toHaveCount(0);
});

test('sign-in returns to the tutor and reconnect keeps a draft without re-enabling lesson data', async ({
  page,
}) => {
  await page.goto('/#progress/memory/m-trig-a8');
  const { dialog, button, input, open, replies } = tutor(page);
  await open();
  await button('Увійти в акаунт').click();
  const player = account('Леся');
  const auth = page.getByRole('dialog');
  await auth.getByRole('button', { name: /Немає акаунта/ }).click();
  await auth.getByLabel('Логін').fill(player.username);
  await auth.getByLabel('Пароль').fill(player.password);
  await auth.getByRole('button', { name: 'Зареєструватися', exact: true }).click();
  await expect(button('Зберегти й підключити')).toBeVisible();
  await button('Закрити помічника').click();
  await page.getByRole('button', { name: 'Запитати ШІ' }).click();
  await dialog.getByLabel('API-ключ OpenRouter').fill('fixture-free');
  await button('Зберегти й підключити').click();
  await dialog.locator('.tutor-context > summary').click();
  await dialog.getByLabel('Додавати до наступних запитань').uncheck();
  await dialog.locator('.tutor-context > summary').click();
  await input.fill('Приклад подвійного кута');
  await page.route(
    '**/api/assistant/ask',
    (route) => route.fulfill({ status: 401, json: { error: 'Сеанс завершився' } }),
    { times: 1 },
  );
  await button('Надіслати').click();
  await expect(dialog.getByText('Сеанс завершився')).toBeVisible();
  await button('Почати чат').click();
  await expect(input).toHaveValue('Приклад подвійного кута');
  const retry = page.waitForRequest((r) => r.url().endsWith('/api/assistant/ask'));
  await button('Надіслати').click();
  expect((await retry).postDataJSON()).toMatchObject({ context: '', history: [] });
  await expect(replies.first().locator('.katex-display')).toBeVisible();
});

test('a short screen keeps retry and send reachable with lesson data, a long draft and a photo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/#progress/memory/m-trig-a8');
  await authenticate(page, account('Катя'));
  const { dialog, button, input, replies } = tutor(page);
  await page.getByRole('button', { name: 'Запитати ШІ' }).click();
  await button('Gemini').click();
  await dialog.getByLabel('API-ключ Gemini').fill('fixture-personal-key');
  await button('Зберегти й підключити').click();
  await dialog.locator('.tutor-context > summary').click();
  await dialog.getByLabel('Додавати до наступних запитань').uncheck();
  await dialog.locator('input[type=file]').setInputFiles('public/apple-touch-icon.png');
  await expect(dialog.getByAltText('Зображення для перевірки')).toBeVisible();
  const draft = 'Завдання для перевірки.\n'.repeat(30);
  await input.fill(draft);
  await page.route(
    '**/api/assistant/ask',
    (route) =>
      route.fulfill({
        status: 502,
        json: { error: 'Сервіс ШІ не відповів. Спробуйте ще раз або змініть модель.' },
      }),
    { times: 1 },
  );
  await button('Надіслати').click();
  await expect(button('Повторити')).toBeInViewport({ ratio: 1 });
  await expect(button('Надіслати')).toBeInViewport({ ratio: 1 });
  await expect(input).toHaveValue(draft);
  await expect(dialog.locator('details')).not.toHaveAttribute('open');
  await page.setViewportSize({ width: 640, height: 320 });
  const retry = page.waitForRequest((r) => r.url().endsWith('/api/assistant/ask'));
  await button('Повторити').click();
  expect((await retry).postDataJSON().context).toBe('');
  await expect(replies.first().locator('.katex-display')).toBeVisible();
  await assertFits(page);
});

test('the personal tutor carries only the chosen formula into a conversation and resets on sign-out', async ({
  page,
}) => {
  await page.goto('/#progress/memory/m-trig-a8');
  await authenticate(page, account('Остап'));
  const note = 'Приватний запис про два квадрати';
  await page.getByLabel('Моя асоціація').fill(note);
  await page.getByRole('button', { name: 'Зберегти асоціацію' }).click();
  await expect(page.getByRole('button', { name: 'Збережено' })).toBeVisible();

  const asks: {
    question: string;
    context: string;
    mode: string;
    history: unknown[];
    style: string;
    photo?: string;
  }[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/assistant/ask')) asks.push(request.postDataJSON());
  });
  const { dialog, button, input, open, replies } = tutor(page);
  await page.getByRole('button', { name: 'Запитати ШІ' }).click();
  await expect(dialog).not.toContainText(note);
  await dialog.getByLabel('API-ключ OpenRouter').fill('fixture-free');
  await button('Зберегти й підключити').click();
  await expect(input).toHaveValue(/Як запам’ятати/);
  await expect(dialog.getByLabel('Спосіб допомоги')).toHaveValue('memory');
  await expect(dialog.locator('input[type=password]')).toHaveCount(0);
  await dialog.locator('.tutor-context > summary').click();
  await expect(dialog.locator('details .katex')).toBeVisible();
  await dialog.locator('.tutor-context > summary').click();
  expect(asks).toEqual([]);
  await input.press('Enter');
  await expect(replies.first().locator('.katex-display')).toBeVisible();
  expect(asks[0]).toMatchObject({ mode: 'memory', history: [], style: 'simple' });
  expect(asks[0].context).toContain('Косинус подвійного кута');
  expect(JSON.stringify(asks)).not.toContain(note);
  await dialog.getByRole('button', { name: /^Налаштування ШІ/ }).click();
  await button('Покроково').click();
  await button('Зберегти й повернутися').click();
  await dialog.locator('.tutor-context > summary').click();
  await dialog.getByLabel('Додавати до наступних запитань').uncheck();
  await dialog.locator('.tutor-context > summary').click();
  await input.fill('Поясни ще раз');
  await input.press('Shift+Enter');
  await expect(input).toHaveValue('Поясни ще раз\n');
  await input.press('Control+Enter');
  await expect(replies.nth(1).locator('.katex-display')).toBeVisible();
  expect(asks[1]).toMatchObject({ context: '', style: 'detail' });
  expect(asks[1].history).toHaveLength(1);

  await input.fill('Збережена чернетка');
  await button('Закрити помічника').click();
  await open();
  await expect(replies).toHaveCount(2);
  await expect(input).toHaveValue('Збережена чернетка');
  expect(await input.evaluate((el) => el.clientHeight)).toBeGreaterThan(35);
  await button('Новий чат').click();
  await expect(replies).toHaveCount(0);
  await expect(input).toHaveValue('');
  await expect(dialog.locator('details')).toHaveCount(0);
  await button('Закрити помічника').click();
  await signOut(page);
  await open();
  await expect(button('Увійти в акаунт')).toBeVisible();
  await expect(dialog).not.toContainText(note);
  expect(asks).toHaveLength(2);
});

test('phone chat keeps a failed question, limits photos to one turn and supports all personal adapters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/#courses');
  await authenticate(page, account('Іван'));
  const { button, input, open, dialog, replies } = tutor(page);
  await open();
  for (const provider of ['OpenRouter', 'Gemini', 'Claude', 'OpenAI']) {
    await button(provider).click();
    await dialog.getByLabel('API-ключ ' + provider).fill('fixture-personal-key');
    await button('Зберегти й підключити').click();
    await expect(input).toBeVisible();
    await dialog.getByRole('button', { name: /Як запам’ятати формулу косинуса/ }).click();
    await expect(input).toHaveValue(/Як запам’ятати/);
    if (provider === 'Gemini') {
      await page.context().setOffline(true);
      await button('Надіслати').click();
      await expect(dialog.getByRole('alert')).toContainText('Немає зв’язку');
      await expect(input).toHaveValue(/Як запам’ятати/);
      await page.context().setOffline(false);
      await button('Повторити').click();
    } else await button('Надіслати').click();
    await expect(replies.first().locator('.katex-display')).toBeVisible();
    if (provider === 'OpenAI') {
      await dialog.locator('input[type=file]').setInputFiles('public/apple-touch-icon.png');
      await expect(dialog.getByAltText('Зображення для перевірки')).toBeVisible();
      await expect(dialog.getByLabel('Спосіб допомоги')).toHaveValue('check');
      const request = page.waitForRequest((r) => r.url().endsWith('/api/assistant/ask'));
      await button('Надіслати').click();
      const photo = (await request).postDataJSON();
      expect(photo.photo).toMatch(/^\/9j\//);
      await expect(replies.nth(1).locator('.katex-display')).toBeVisible();
      await expect(dialog.getByAltText('Зображення для перевірки')).toHaveCount(0);
      await input.fill('Дай лише підказку');
      const next = page.waitForRequest((r) => r.url().endsWith('/api/assistant/ask'));
      await button('Надіслати').click();
      const followup = (await next).postDataJSON();
      expect(followup.photo).toBeUndefined();
      expect(JSON.stringify(followup)).not.toContain('fixture-personal-key');
      expect(followup.history).toHaveLength(2);
      await button('Зупинити').click();
      await expect(input).toHaveValue('Дай лише підказку');
      await expect(replies).toHaveCount(2);
    }
    await assertFits(page);
    await dialog.getByRole('button', { name: /^Налаштування ШІ/ }).click();
    await button('Вимкнути').click();
    await expect(dialog.getByRole('log')).toHaveCount(0);
    await expect(dialog).not.toContainText('Як запам’ятати формулу косинуса');
  }
});

test('a saved key survives reload and can be removed without reconnecting', async ({ page }) => {
  await page.goto('/#courses');
  await authenticate(page, account('Оля'));
  const { dialog, button, input, open } = tutor(page);
  await open();
  const key = 'test-only-personal-key';
  await dialog.getByLabel('API-ключ OpenRouter').fill(key);
  await button('Зберегти й підключити').click();
  await expect(input).toBeVisible();
  await page.reload();
  await open();
  await expect(button('Почати чат')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    key,
  );
  await button('Замінити ключ').click();
  await expect(dialog.getByLabel('API-ключ OpenRouter')).toHaveValue('');
  await button('Скасувати').click();
  await button('Видалити ключ').click();
  await button('Так, видалити').click();
  await expect(dialog.getByLabel('API-ключ OpenRouter')).toHaveValue('');
  await page.reload();
  await open();
  await expect(button('Зберегти й підключити')).toBeVisible();
});

test('another device can use an account key and loses access when the key is deleted', async ({
  page,
  browser,
}) => {
  const learner = account('Остап');
  await page.goto('/#courses');
  await authenticate(page, learner);
  const first = tutor(page);
  await first.open();
  const key = 'fixture-free-personal-mobile';
  await first.dialog.getByLabel('API-ключ OpenRouter').fill(key);
  await first.button('Зберегти й підключити').click();
  await expect(first.input).toBeVisible();

  const phone = await browser.newPage({ viewport: { width: 360, height: 760 } });
  try {
    await phone.goto(page.url());
    await authenticate(phone, learner, 'login');
    const second = tutor(phone);
    await second.open();
    await expect(second.dialog.getByLabel('API-ключ OpenRouter')).toHaveCount(0);
    const resumed = phone.waitForRequest((r) => r.url().endsWith('/assistant/resume/openrouter'));
    await second.button('Почати чат').click();
    expect((await resumed).postDataJSON()).toEqual({});
    await second.input.fill('Як обрати знак у другій чверті?');
    await second.button('Надіслати').click();
    await expect(second.replies.first()).toBeVisible();
    for (const device of [page, phone]) {
      expect(
        JSON.stringify(await device.context().storageState({ indexedDB: true })),
      ).not.toContain(key);
    }
    await first.dialog.getByRole('button', { name: /Налаштування ШІ/ }).click();
    await first.button('Вимкнути').click();
    await first.button('Видалити ключ').click();
    await first.button('Так, видалити').click();
    await expect(first.dialog.getByLabel('API-ключ OpenRouter')).toHaveValue('');
    await second.input.fill('Дай ще одну вправу');
    const denied = phone.waitForResponse((r) => r.url().endsWith('/assistant/ask'));
    await second.button('Надіслати').click();
    expect((await denied).status()).toBe(401);
    await expect(second.dialog.getByLabel('API-ключ OpenRouter')).toHaveValue('');
    await assertFits(phone);
  } finally {
    await phone.close();
  }
});
