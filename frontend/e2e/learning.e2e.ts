import { expect, test, type Page } from '@playwright/test';
import { account, authenticate, assertFits, readDatabase, signOut } from './accounts';

const lesson = '/#courses/alg-trig-adv/lesson/double-cos/check';
const completed = 'alg-trig-adv/double-cos';
const formulaId = 'm-trig-a9';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choice = (page: Page, latex: string) =>
  page.locator('.cr-option').filter({ has: page.locator('annotation').filter({ hasText: latex }) });

function readReview(page: Page, uid: string, source: 'local' | 'idb') {
  return page.evaluate(
    async ({ uid: user, source: store, formulaId: card }) => {
      const key = 'formularium_srs_v1.' + user;
      if (store === 'local') return JSON.parse(localStorage.getItem(key) || '{}')[card] ?? null;
      return new Promise((resolve, reject) => {
        const db = indexedDB.open('formularium_uk_db');
        db.onsuccess = () => {
          const lookup = db.result.transaction('kv').objectStore('kv').get(key);
          lookup.onsuccess = () => {
            resolve(lookup.result?.[card] ?? null);
            db.result.close();
          };
          lookup.onerror = () => reject(lookup.error);
        };
        db.onerror = () => reject(db.error);
      });
    },
    { uid, source, formulaId },
  );
}

test('lesson, persisted mistake, retry and account isolation on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(lesson);
  const first = account('Олена');
  const uid = await authenticate(page, first);
  expect(readDatabase('profile', uid)).toEqual([
    { username: first.username, callsign: first.callsign },
  ]);
  await expect(page.locator('.cr-quiz .cr-option')).toHaveCount(3);
  await choice(page, '1-2\\cos^2\\alpha').click();
  await expect(page.locator('.cr-feedback')).toHaveAttribute('data-ok', 'false');
  await choice(page, '2\\cos^2\\alpha-1').click();
  await button(page, 'Далі').click();
  await choice(page, '2\\sin^2\\alpha-1').click();
  await choice(page, '1-2\\sin^2\\alpha').click();
  await button(page, 'Далі').click();
  await page.getByLabel('Числова відповідь').fill('-7/25');
  await button(page, 'Перевірити').click();
  await expect(page.getByRole('heading', { name: 'Урок пройдено' })).toBeVisible();
  await assertFits(page);

  // Assert both writes before reloading. A stale backup must not mask a broken primary write.
  for (const source of ['local', 'idb'] as const) {
    await expect
      .poll(() => readReview(page, uid, source), { message: 'progress persisted in ' + source })
      .toMatchObject({
        wrongCount: 2,
        correctCount: 1,
        lastMistake: { kind: 'lesson', answer: '2\\sin^2\\alpha-1' },
      });
  }
  await page.reload();
  await expect(page.locator('.cr-quiz')).toBeVisible();
  expect(
    await page.evaluate(
      ({ uid: user, completed: lessonId }) =>
        JSON.parse(localStorage.getItem('mogformulas.courses.v1.' + user) || '{}').reviews?.[
          lessonId
        ],
      { uid, completed },
    ),
  ).toMatchObject({ passes: 0, completed: expect.any(Number), due: expect.any(Number) });
  await page.goto('/#progress');
  await expect(page.getByText(/Помилок 2 з 3/)).toBeVisible();
  await button(page, 'Повторити · 1').click();
  await expect(page.getByText('Класика', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Косинус подвійного кута/).first()).toBeVisible();
  await assertFits(page);

  // The final successful check in the lesson has already advanced repetitions to 1.
  // At this level the focused classic review presents the full identity among four options.
  const identity = '\\cos 2\\alpha = 2\\cos^2\\alpha - 1 = 1 - 2\\sin^2\\alpha';
  await page
    .locator('.ui-answer')
    .filter({ has: page.locator('annotation').filter({ hasText: identity }) })
    .click();
  await expect
    .poll(() => readReview(page, uid, 'idb'))
    .toMatchObject({ correctCount: 2, repetitions: 2, wrongCount: 2 });
  await page.reload();
  await expect(page.getByRole('heading', { name: /Робота над помилками.*0/ })).toBeVisible();
  await button(page, 'Уся історія').click();
  await expect(page.getByText('Закріплено', { exact: true })).toBeVisible();

  await signOut(page);
  const other = await authenticate(page, account('Андрій'));
  expect(other).not.toBe(uid);
  await page.goto('/#progress');
  await expect(page.getByRole('heading', { name: /Робота над помилками.*0/ })).toBeVisible();
  expect(await readReview(page, other, 'local')).toBeNull();
  expect(await readReview(page, other, 'idb')).toBeNull();
  await signOut(page);
  expect(await authenticate(page, first, 'login')).toBe(uid);
  await page.reload();
  await button(page, 'Уся історія').click();
  await expect(page.getByText(/Помилок 2 з 4/)).toBeVisible();
  // Lose the fast cache only. The second local copy must actually restore this account.
  await page.evaluate((key) => localStorage.removeItem(key), 'formularium_srs_v1.' + uid);
  await page.reload();
  await button(page, 'Уся історія').click();
  await expect(page.getByText(/Помилок 2 з 4/)).toBeVisible();
  await expect
    .poll(() => readReview(page, uid, 'local'))
    .toMatchObject({ wrongCount: 2, correctCount: 2 });
});
