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

test('the featured cosine lesson keeps the circle, readings and graph on the same turn', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#courses');
  const featured = page.getByRole('region', { name: 'Вибрані уроки' });
  await featured.getByRole('button', { name: /Косинус подвійного кута/ }).click();
  await expect(page).toHaveURL(/double-cos\/explain$/);
  const circle = page.getByRole('img', { name: /Одиничне коло/ });
  const slider = page.getByRole('slider', { name: 'Кут α' });
  const readings = page.locator('.cr-lab .cr-readout dd');
  await expect(readings).toHaveText(['30°', '0,866', '0,5', '60°', '0,5', '0,866']);

  // Drag from the bottom of the circle to the right. Both points coincide at the end.
  const box = await circle.boundingBox();
  if (!box) throw new Error('The unit circle is missing');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const radius = box.height * 0.37;
  await page.mouse.move(x, y + radius);
  await page.mouse.down();
  await expect(slider).toHaveValue('270');
  await page.mouse.move(x + radius, y, { steps: 6 });
  await page.mouse.up();
  await expect(slider).toHaveValue('360');
  await expect(circle).toHaveAttribute('aria-label', /2α дорівнює 720°/);
  await expect(readings).toHaveText(['360°', '1', '0', '720°', '1', '0']);
  await expect(
    page.getByRole('img', { name: /Графіки cos α і cos 2α для кута 360°/ }),
  ).toBeVisible();
});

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

test('reduction separates the quadrant sign from the cofunction swap on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/#courses/alg-trig-base/lesson/reduction/explain');
  const lab = page.locator('.cr-reduction');
  const pick = (group: string, name: string) =>
    lab.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();
  await expect(lab).toContainText('cos(90° + 30°)');
  await expect(lab.locator('.fn-read')).toContainText('120° (2π/3 рад)');
  await expect(lab.locator('.fn-read')).toContainText('y = −0,5');
  await pick('Знак відповіді', '+');
  await expect(lab).toContainText('Перевірте знак');
  await pick('Знак відповіді', '−');
  await pick('Функція після зведення', 'sin');
  await expect(lab).toContainText('cos(90° + α) = −sin α');
  await pick('Від якої осі рахуємо', '180°');
  await pick('Напрям повороту', '− α');
  await pick('Знак відповіді', '−');
  await pick('Функція після зведення', 'cos');
  await expect(lab).toContainText('cos(180° − α) = −cos α');
  await expect(lab.locator('.fn-read')).toContainText('150°');
  await pick('Початкова функція', 'ctg');
  await expect(lab.locator('.fn-read')).toContainText('y = −√3 ≈ −1,732');
  await pick('Від якої осі рахуємо', '360°');
  await pick('Напрям повороту', '+ α');
  await expect(lab.locator('.fn-read')).toContainText('30° (π/6 рад)');
  await expect(page.getByRole('table', { name: 'Знаки функцій у чвертях' })).toBeVisible();
  await page.getByText('Звірити відповідь', { exact: true }).click();
  await expect(page.locator('.cr-oral details p')).toContainText('250°');
  await assertFits(page);
});

test('logarithm and comparison plots change values and respect gaps', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 790 });
  await page.goto('/#courses/alg-log/lesson/log/explain');
  const lab = page.locator('.cr-lab');
  await expect(lab.locator('dd').last()).toHaveText('1');
  await button(page, 'a = 0,5').click();
  await expect(lab.locator('dd').last()).toHaveText('−1');
  const graph = page.locator('.fn-graph');
  await graph.getByRole('checkbox').check();
  const comparison = graph.locator('.fn-compared-point');
  await expect(comparison).toBeVisible();
  await graph.getByRole('slider').press('End');
  await expect(graph.locator('.fn-compare strong')).toHaveText('≈ −2,322');
  await graph.getByRole('slider').press('Home');
  await expect(graph.locator('.fn-read')).toContainText('не визначено');
  await expect(comparison).toHaveCount(0);
  await graph.getByLabel('Розділ графіків').selectOption('Тригонометрія');
  await graph.getByLabel('Виберіть функцію').selectOption('tan');
  await expect(graph.locator('.fn-read')).toContainText('45°');
  for (let i = 0; i < 9; i++) await graph.getByRole('slider').press('ArrowRight');
  await expect(graph.locator('.fn-read')).toContainText('не визначено');
  await button(page, 'Повернути початковий графік').click();
  await expect(graph.getByLabel('Виберіть функцію')).toHaveValue('log');
  await assertFits(page);
});

test('the table plots the selected angle and separates the incorrect sample from its explanation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 350, height: 760 });
  await page.goto('/#courses/alg-trig-base/lesson/values/formulas');
  const select = page.getByLabel('Формула з теми');
  await select.selectOption('m-trig-t30');
  await page.locator('.fn-graph > summary').click();
  await expect(page.locator('.fn-read')).toContainText('120° (2π/3 рад)');
  await expect(page.locator('.fn-read')).toContainText('y = −0,5');
  const reveal = page.locator('.cr-error-detail');
  await expect(reveal.locator('p')).toBeHidden();
  await reveal.locator('summary').click();
  await expect(reveal.locator('p')).toContainText('II чверті');
  await select.selectOption('m-trig-t31');
  await expect(reveal.locator('p')).toBeHidden();
  await assertFits(page);
});

test('substitution relates a primitive to its integrand and physics explanations reveal an oral check', async ({
  page,
}) => {
  await page.setViewportSize({ width: 350, height: 765 });
  await page.goto('/#courses/alg-integ/lesson/substitution/explain');
  const graph = page.locator('.fn-graph');
  await graph.getByRole('checkbox', { name: /Первісна/ }).check();
  await expect(graph.locator('.fn-compare strong')).toHaveText('≈ 0,112');
  await expect(graph.locator('.fn-read')).toContainText('y = 0,2');
  await expect(graph.locator('.fn-help')).toContainText('первісна зростає');
  const markers = await graph
    .locator('svg.fn-plane circle')
    .evaluateAll((points) =>
      points.map((point) => [point.getAttribute('cx'), point.getAttribute('cy')]),
    );
  expect(markers).toHaveLength(2);
  expect(markers[0][0]).toBe(markers[1][0]);
  expect(markers[0][1]).not.toBe(markers[1][1]);
  await assertFits(page);
  await page.goto('/#curriculum');
  await page
    .locator('.lib-topics[data-subject=physics]')
    .getByRole('button', { name: 'Довідник і картки' })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText(/^Пояснення \(/).click();
  const article = dialog.locator('article').first();
  await article.getByText('Звірити відповідь').click();
  await expect(article.getByText(/п’ять проміжків/)).toBeVisible();
  await assertFits(page);
});
