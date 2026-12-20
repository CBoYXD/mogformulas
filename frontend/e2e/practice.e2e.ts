import { expect, test, type Page } from '@playwright/test';
import { assertFits } from './accounts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const doubleCos = ['\\cos 2\\alpha', '=', '\\cos^2\\alpha', '-', '\\sin^2\\alpha'];

// Independent examples from the book. No generated task, random seed or game state is imported.
const media = [
  { id: 'p-med-1', title: 'Швидкість дрейфу носіїв', latex: 'v_d = \\frac{I}{n|q|S}' },
  { id: 'p-med-2', title: 'Опір провідника і температура', latex: 'R = R_0(1+\\alpha\\Delta T)' },
  { id: 'p-med-3', title: 'Перший закон електролізу Фарадея', latex: 'm = kIt' },
  { id: 'p-med-4', title: 'Електрохімічний еквівалент', latex: 'k = \\frac{M}{Fz}' },
];

function records(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('formularium_srs_v1') || '{}'));
}

async function optionLatex(page: Page) {
  return page
    .locator('.pp-choices button')
    .evaluateAll((buttons) => buttons.map((b) => b.querySelector('annotation')?.textContent));
}

async function place(page: Page, part: string) {
  const tiles = page.locator('.pp-tile:enabled');
  const labels = await tiles.evaluateAll((buttons) =>
    buttons.map((b) => b.getAttribute('aria-label')?.split(' · ')[1]),
  );
  expect(labels, 'available pieces').toContain(part);
  await tiles.nth(labels.indexOf(part)).click();
}

async function finish(page: Page, result: string) {
  await button(page, 'До результату').click();
  await expect(page.locator('.pp-total')).toHaveText(result);
  await assertFits(page);
}

test('three keyboard-accessible categories retain the original classic and treasure screens', async ({
  page,
}) => {
  await page.goto('/#games');
  await expect(tab(page, 'Навчання')).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: /Увімкнути .* тему/ }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  await assertFits(page);
  await page.locator('button[data-mode="classic"]').click();
  await expect(page.locator('.mg-play[data-mode="classic"]')).toBeVisible();
  await expect(button(page, 'Розпочати')).toBeEnabled();
  await button(page, 'До вибору режиму').click();
  await tab(page, 'Навчання').press('ArrowRight');
  await expect(tab(page, 'Аркада')).toHaveAttribute('aria-selected', 'true');
  await assertFits(page);
  await page.locator('button[data-mode="treasure"]').click();
  await expect(page).toHaveURL(/#games\/treasure$/);
  await expect(button(page, 'Зіграти вдвох')).toBeVisible();
  await button(page, 'До вибору режиму').click();
  await expect(tab(page, 'Аркада')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Змагання').click();
  await expect(page.getByRole('button', { name: /Рейтингова хвилина/ })).toBeVisible();
  await assertFits(page);
  await page.getByRole('button', { name: /Власна кімната/ }).click();
  await expect(page).toHaveURL(/#duels\/room$/);
});

test('missing pieces hide after preview and a direct passport check starts closed-book', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#games');
  await page.locator('button[data-mode="missing"]').click();
  await expect(page).toHaveURL(/#games\/missing$/);
  await page.locator('.pp-options select').selectOption('alg-integ');
  await button(page, 'Два').click();
  await button(page, '2 с').click();
  await button(page, 'Розпочати').click();
  await expect(page.locator('.pp-preview')).toBeVisible();
  await expect(page.locator('.pp-slot')).toHaveCount(2);
  await expect(page.locator('.pp-preview')).toHaveCount(0);
  await assertFits(page);
  await button(page, 'До тренувань').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('.pp-slot[data-filled=true]')).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти', exact: true }).click();
  await expect(page).toHaveURL(/#games$/);
  expect(await records(page)).toEqual({});
  await page.getByRole('button', { name: /Паспорти формул/ }).click();
  await page.getByRole('searchbox', { name: 'Знайти формулу' }).fill('Косинус подвійного кута');
  await button(page, 'Косинус подвійного кута (основна форма) · Незнайома').click();
  await expect(page).toHaveURL(/#progress\/memory\/m-trig-a8$/);
  await button(page, 'Що зникло?').click();
  await expect(page).toHaveURL(/#games\/missing\/m-trig-a8$/);
  await expect(page.locator('.pp-slot')).toHaveCount(1);
  await expect(page.locator('.pp-preview')).toHaveCount(0);
  const gap = await page
    .locator('.pp-assembly > *')
    .evaluateAll((nodes) => nodes.findIndex((n) => n.tagName === 'BUTTON'));
  await place(page, doubleCos[gap]);
  await button(page, 'Перевірити').click();
  await finish(page, '1 / 1');
  await expect
    .poll(() => records(page))
    .toMatchObject({ 'm-trig-a8': { correctCount: 1, memory: { stage: 2 } } });
  await page.goBack();
  await expect(page.locator('.mem-certificate .mem-tier')).toHaveText('Знавець');
  await button(page, 'Конструктор').click();
  await expect(page).toHaveURL(/#games\/builder\/m-trig-a8$/);
  await expect(page.locator('.pp-slot')).toHaveCount(5);
});

test('builder reorders the full equation with two decoys, protects hints and saved progress', async ({
  page,
}) => {
  await page.goto('/#games/builder/m-trig-a8');
  await expect(page.locator('.pp-slot')).toHaveCount(5);
  await expect(page.locator('.pp-tile')).toHaveCount(7);
  await expect(page.locator('.pp-preview, .pp-hint')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  await assertFits(page);
  await place(page, '=');
  await page.keyboard.press('Backspace');
  await expect(button(page, 'Перевірити')).toBeDisabled();
  for (const part of doubleCos) await place(page, part);
  await button(page, 'Перевірити').click();
  await expect(page.locator('.pp-feedback')).toHaveAttribute('data-result', 'hit');
  await finish(page, '1 / 1');
  await page.reload();
  await expect(page.locator('.pp-tile')).toHaveCount(7);
  await expect
    .poll(() => records(page))
    .toMatchObject({ 'm-trig-a8': { correctCount: 1, wrongCount: 0, memory: { stage: 3 } } });
  await page.goto('/#games/builder/p-med-3');
  await expect(page.locator('.pp-slot')).toHaveCount(3);
  await button(page, 'Підказка').click();
  await expect(page.locator('.pp-hint')).toBeVisible();
  for (const part of ['m', '=', 'kIt']) await place(page, part);
  await button(page, 'Перевірити').click();
  await finish(page, '1 / 1');
  await expect
    .poll(() => records(page))
    .toMatchObject({ 'p-med-3': { correctCount: 1, memory: { stage: 0 } } });
  await button(page, 'Змінити тему').click();
  await expect(page).toHaveURL(/#games\/builder$/);
  await page.reload();
  await expect(page.locator('.pp-setup')).toBeVisible();
});

test('truth and reverse take keyboard answers only once and store independent reviews', async ({
  page,
}) => {
  await page.goto('/#games/truth/m-trig-a8');
  await expect(page.locator('.pp-verdict')).toBeVisible();
  const formula = await page.locator('.pp-formula annotation').first().textContent();
  const genuine = formula === doubleCos.join(' ');
  if (!genuine) expect(formula).toBe('\\cos 2\\alpha = \\sin^2\\alpha - \\cos^2\\alpha');
  await page.keyboard.press(genuine ? '1' : '2');
  await page.keyboard.press(genuine ? '2' : '1');
  await expect(page.locator('.pp-verdict button:disabled')).toHaveCount(2);
  await finish(page, '1 / 1');
  await page.goto('/#games/reverse/m-trig-a8');
  await expect(page.locator('.pp-textual .pp-choice-body')).toHaveCount(4);
  const labels = await page.locator('.pp-textual .pp-choice-body').allTextContents();
  const i = labels.findIndex(
    (value) =>
      value === 'Косинус подвійного кута (основна форма)' ||
      value === 'Різниця квадратів косинуса й синуса одинарного кута.',
  );
  expect(i).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(String(i + 1));
  await finish(page, '1 / 1');
  await expect
    .poll(() => records(page))
    .toMatchObject({
      'm-trig-a8': { correctCount: 2, wrongCount: 0, memory: { stage: 1, timed: 2 } },
    });
});

test('twins stores the concrete confusion and uses it on the next visit', async ({ page }) => {
  await page.goto('/#games/twins/m-trig-a8');
  await expect(page.locator('.pp-twins button')).toHaveCount(2);
  const triple = '\\cos 3\\alpha = 4\\cos^3\\alpha - 3\\cos\\alpha';
  const labels = await optionLatex(page);
  expect(labels).toContain(triple);
  await page.locator('.pp-twins button').nth(labels.indexOf(triple)).click();
  await expect(page.locator('.pp-feedback')).toHaveAttribute('data-result', 'miss');
  await finish(page, '0 / 1');
  await page.locator('.pp-misses summary').click();
  await expect(button(page, 'До уроку')).toBeVisible();
  await expect
    .poll(() => records(page))
    .toMatchObject({
      'm-trig-a8': {
        wrongCount: 1,
        lastMistake: { kind: 'twins', answer: triple },
        memory: { confusions: [{ formulaId: 'm-trig-a15', count: 1 }] },
      },
    });
  await page.reload();
  await expect(page.locator('.pp-instruction')).toContainText('Ви вже плутали ці записи');
  const retry = await optionLatex(page);
  expect(retry).toContain(doubleCos.join(' '));
  await page
    .locator('.pp-twins button')
    .nth(retry.indexOf(doubleCos.join(' ')))
    .click();
  await finish(page, '1 / 1');
  await expect
    .poll(() => records(page))
    .toMatchObject({ 'm-trig-a8': { wrongCount: 1, correctCount: 1 } });
  await page.goto('/#progress/memory/m-trig-a8');
  await button(page, 'Косинус потрійного кута').click();
  await expect(page).toHaveURL(/#progress\/memory\/m-trig-a15$/);
});

test('pairs on a phone links expressions in both directions and saves all four reviews', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#games/pairs/phy-media');
  await expect(page.locator('.pp-options select')).toHaveValue('phy-media');
  await button(page, 'Розпочати').click();
  await expect(page.locator('.pp-column button')).toHaveCount(8);
  await assertFits(page);
  const titles = page.locator('.pp-column').first().locator('button');
  const formulas = page.locator('.pp-column').last().locator('button');
  for (const [i, entry] of media.entries()) {
    const name = titles.filter({ hasText: entry.title });
    const expression = formulas.filter({
      has: page.locator('annotation').filter({ hasText: entry.latex }),
    });
    if (i % 2 === 0) {
      await name.click();
      await expression.click();
    } else {
      await expression.click();
      await name.click();
    }
  }
  await expect(page.locator('.pp-pairs path')).toHaveCount(4);
  await button(page, 'Перевірити · 4/4').click();
  await expect(page.locator('.pp-message')).toContainText('Правильних пар · 4/4');
  await finish(page, '4 / 4');
  await expect
    .poll(() => records(page))
    .toMatchObject(
      Object.fromEntries(media.map((c) => [c.id, { correctCount: 1, wrongCount: 0 }])),
    );
});

test('marathon fails immediately, then covers every formula in a successful rematch', async ({
  page,
}) => {
  await page.goto('/#progress/profile');
  await expect(button(page, 'Лавр')).toBeDisabled();
  await page.goto('/#games/marathon/phy-media');
  await button(page, 'Розпочати').click();
  const choose = async (wrong: boolean) => {
    const name = await page.locator('.pp-prompt h2').innerText();
    const entry = media.find((c) => c.title === name);
    expect(entry).toBeDefined();
    const labels = await optionLatex(page);
    const index = labels.indexOf(entry!.latex);
    expect(index).toBeGreaterThanOrEqual(0);
    await page
      .locator('.pp-choices button')
      .nth(wrong ? (index + 1) % 4 : index)
      .click();
    return name;
  };
  await choose(true);
  await expect(page.locator('.pp-message')).toContainText('Марафон перервано');
  await finish(page, '0 / 4');
  await button(page, 'Спробувати ще').click();
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('.pp-count')).toHaveText(i + 1 + ' / 4');
    seen.add(await choose(false));
    if (i < 3) await button(page, 'Далі').click();
  }
  expect(seen.size).toBe(4);
  await finish(page, '4 / 4');
  await expect(page.getByRole('heading', { name: 'Усю тему пройдено без помилок' })).toBeVisible();
  await expect
    .poll(() => records(page))
    .toMatchObject(Object.fromEntries(media.map((c) => [c.id, { correctCount: 1 }])));
  const saved = Object.values(await records(page)) as Array<{ memory: { records?: unknown[] } }>;
  expect(saved.flatMap((s) => s.memory.records ?? [])).toContainEqual(
    expect.objectContaining({ topicId: 'phy-media', mode: 'marathon', correct: 4, total: 4 }),
  );
  await page.goto('/#progress/memory');
  await button(page, 'Рекорди за темами').click();
  const record = page
    .locator('.mem-records article')
    .filter({ hasText: 'Електричний струм у різних середовищах' });
  await expect(record.locator('dl > div').filter({ hasText: 'Марафон' })).toContainText('4/4');
  await record.getByRole('button', { name: 'Марафон · 4' }).click();
  await expect(page).toHaveURL(/#games\/marathon\/phy-media$/);
  await expect(page.locator('.pp-options select')).toHaveValue('phy-media');
  await page.goto('/#progress/profile');
  await button(page, 'Лавр').click();
  await expect(page.locator('.mf-identity .mf-avatar[data-border="laurel"]')).toBeVisible();
  await page.goto('/#games/treasure');
  await expect(page.locator('.mg-guide svg .mf-laurel')).toBeVisible();
  await page.reload();
  await expect(page.locator('.mg-guide svg .mf-laurel')).toBeVisible();
});

test('long systems, fractions and multiple equalities fit a narrow screen without animation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#games');
  await page.getByRole('button', { name: /Увімкнути .* тему/ }).click();
  for (const [name, prompt] of [
    ['builder/m-lin-10', 'Система з безліччю розв’язків'],
    ['builder/m-trig-a13', 'Універсальна тригонометрична підстановка'],
    ['builder/m-der-17', 'Геометричний і фізичний зміст похідної'],
    ['pairs/m-vec-10', 'Косинус кута між векторами в просторі'],
    ['builder/m-vec-10', 'Косинус кута між векторами в просторі'],
    ['missing/m-int-19', 'Інтегрування частинами'],
    ['truth/m-stp-6', 'Площа бічної поверхні правильної піраміди'],
  ]) {
    await page.goto('/#games/' + name);
    const mode = name.split('/')[0];
    await expect(
      page.locator('.pp-practice[data-practice="' + mode + '"] .pp-stage'),
    ).toBeVisible();
    if (mode === 'pairs') {
      await expect(page.locator('.pp-column').first()).toContainText(prompt);
      await page
        .locator('.pp-column')
        .last()
        .locator('button')
        .filter({
          has: page.locator('annotation').filter({ hasText: '\\cos\\varphi = \\frac{a_x b_x' }),
        })
        .click();
      await expect(page.locator('.pp-pair-inspect')).toBeInViewport();
    } else {
      await expect(page.locator('.pp-prompt h2')).toContainText(prompt);
    }
    await page.evaluate(() => document.fonts.ready);
    await assertFits(page);
    const oversized = await page
      .locator('.pp-tile, .pp-fixed, .pp-column button, .pp-formula')
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.scrollWidth - n.clientWidth > 1)
          .map((n) => n.getAttribute('aria-label')),
      );
    expect(oversized).toEqual([]);
  }
});

test.describe('treasure on touch screens', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' });

  test('three new answers earn a catch, one missed card returns and coins persist once', async ({
    page,
  }) => {
    await page.goto('/#games/treasure');
    await page.locator('.mg-settings select').first().selectOption('physics');
    await page.locator('.mg-settings select').last().selectOption('phy-media');
    await expect(page.locator('.mg-settings')).toContainText('Формул у наборі — 4');
    await button(page, 'Розпочати').tap();

    const titles: string[] = [];
    const prompt = page.locator('#vault-prompt');
    const options = page.locator('.vault-options button:enabled');
    async function question() {
      await expect(options).toHaveCount(4);
      const title = await prompt.innerText();
      const card = media.find((f) => f.title === title);
      expect(card).toBeDefined();
      const labels = await options.evaluateAll((buttons) =>
        buttons.map((b) => b.querySelector('annotation')?.textContent),
      );
      const slot = labels.indexOf(card!.latex);
      expect(slot).toBeGreaterThanOrEqual(0);
      return { title, slot, id: card!.id };
    }

    const missed = await question();
    titles.push(missed.title);
    await assertFits(page);
    await options.nth((missed.slot + 1) % 4).tap();
    for (let n = 0; n < 3; n++) {
      const next = await question();
      expect(titles).not.toContain(next.title);
      titles.push(next.title);
      await expect(page.locator('.vault-charge')).toHaveAttribute(
        'aria-label',
        'До збору · ' + n + ' із 3',
      );
      await options.nth(next.slot).tap();
    }

    await expect(page.locator('.mcf-catch')).toBeVisible();
    await assertFits(page);
    await page.getByRole('button', { name: /^Корона,/ }).tap();
    await expect(page.locator('.vault-total')).toHaveAttribute('aria-label', 'Ваші бали · 150');
    const retry = await question();
    expect(retry.title).toBe(missed.title);
    expect(retry.slot).not.toBe(missed.slot);
    await expect(page.locator('.vault-number')).toContainText('Ще одна спроба');
    await options.nth(retry.slot).tap();

    const result = page.locator('.vault-results');
    await expect(result).toContainText(
      'Правильних відповідей — 4 з 5 · Зборів — 1 · Виправлено — 1',
    );
    await expect(result).toContainText('+7 до гаманця');
    await expect(result).not.toContainText('Повторити невивчені');
    expect((await records(page))[missed.id]).toMatchObject({ wrongCount: 1, correctCount: 1 });
    await button(page, 'Зіграти ще раз').tap();
    await expect(prompt).toBeVisible();
    await expect(prompt).not.toHaveText(missed.title);
    await page.reload();
    await expect(button(page, 'Розпочати')).toBeVisible();
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mogformulas.games.v1.guest') ?? '{}'),
      ),
    ).toMatchObject({ gold: 7, treasure: 150 });
  });
});
