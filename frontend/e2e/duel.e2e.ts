import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { BattleView } from '../src/types/battle';
import { account, authenticate, assertFits, readDatabase } from './accounts';

const final = 'Матч завершено і збережено в рейтингу.';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
// Fixture answers come from the published exercise bank. Do not inspect server memory or intercept a frame.
const answers = new Map(
  readFileSync('../api/src/services/team/study_questions.csv', 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [, , stem, correct] = line.split(';');
      return [stem, '$' + correct + '$'] as const;
    }),
);

function observe(page: Page) {
  let latest: BattleView | null = null;
  const errors: string[] = [];
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/ws/team')) return;
    socket.on('framereceived', ({ payload }) => {
      const data = JSON.parse(String(payload));
      if (data.type === 'battle') latest = data.battle;
      if (data.type === 'error') errors.push(data.code);
    });
  });
  return { snapshot: () => latest, errors };
}

test('classic duel keeps the seat through disconnect and settles exactly once', async ({
  browser,
  baseURL,
}) => {
  const desktop = await browser.newContext({ baseURL });
  const mobile = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    const a = await desktop.newPage(),
      b = await mobile.newPage();
    const host = observe(a),
      guest = observe(b);
    await Promise.all([a.goto('/#duels/online'), b.goto('/#duels/online')]);
    const [winner, loser] = await Promise.all([
      authenticate(a, account('Олег')),
      authenticate(b, account('Олеся')),
    ]);
    for (const p of [a, b]) await expect(button(p, 'Створити кімнату')).toBeEnabled();
    await expect(a.getByTestId('duel-format-duel')).toHaveAttribute('aria-pressed', 'true');
    await a.getByTestId('duel-topic-trigonometry').click();
    await a.getByTestId('duel-diff-easy').click();
    await button(a, 'Створити кімнату').click();
    await expect(a.getByText('Кімната очікує гравців')).toBeVisible();
    const { roomCode, seed } = host.snapshot()!;
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);
    await b.getByLabel('Код кімнати від друга').fill(roomCode);
    await button(b, 'Приєднатися').click();
    for (const p of [a, b]) await button(p, 'Я готовий').click();
    await expect(a.getByTestId('battle-choice')).toHaveCount(4);
    const first = host.snapshot()!.round!;
    expect(first.total).toBe(8);
    await expect(b.getByTestId('battle-choice')).toHaveCount(4);
    await assertFits(b);
    // A real navigation tears down the renderer and TCP connection. Only the other player stays connected.
    await b.goto('about:blank');
    await expect.poll(() => host.snapshot()?.seats.find((s) => !s.isYou)?.connected).toBe(false);
    await b.goto('/#duels');
    await expect(b.getByTestId('battle-choice')).toHaveCount(4);
    await expect.poll(() => host.snapshot()?.seats.find((s) => !s.isYou)?.connected).toBe(true);
    expect(guest.snapshot()?.round?.id).toBe(first.id);
    expect(guest.snapshot()?.seed).toBe(seed);
    for (let index = 0; index < 8; index++) {
      for (const client of [host, guest])
        await expect.poll(() => client.snapshot()?.round?.index).toBe(index);
      const qa = host.snapshot()!.round!,
        qb = guest.snapshot()!.round!;
      expect(qa.correctChoiceId).toBeNull();
      expect(qb.stem).toBe(qa.stem);
      const answer = answers.get(qa.stem);
      expect(answer).toBeDefined();
      const correct = qa.choices.findIndex((c) => c.label === answer);
      const incorrect = qb.choices.findIndex((c) => c.label !== answer);
      expect(correct).toBeGreaterThanOrEqual(0);
      for (const p of [a, b]) {
        await expect(p.getByTestId('use-hint')).toHaveCount(0);
        await expect(button(p, 'Помічник')).toHaveCount(0);
      }
      await a.getByTestId('battle-choice').nth(correct).click();
      await expect
        .poll(() => guest.snapshot()?.round?.seatAnswers.find((s) => s.answered)?.correct)
        .toBeNull();
      await b.getByTestId('battle-choice').nth(incorrect).click();
      await expect.poll(() => host.snapshot()?.round?.correctChoiceId).toBe(qa.choices[correct].id);
    }
    for (const p of [a, b]) await expect(p.getByText(final)).toBeVisible();
    expect([...host.errors, ...guest.errors]).toEqual([]);
    const rows = readDatabase('duel', roomCode, String(seed));
    expect(rows, 'one ledger entry per participant').toHaveLength(2);
    expect(rows[0]).toMatchObject({
      user_id: winner,
      score: 800,
      total_online_score: 800,
      matches_played: 1,
      wins: 1,
    });
    expect(rows[1]).toMatchObject({
      user_id: loser,
      score: 0,
      total_online_score: 0,
      matches_played: 1,
      wins: 0,
    });
    expect(Number(rows[0].rating_delta), 'winner rating must increase').toBeGreaterThan(0);
    expect(Number(rows[1].rating_delta)).toBeLessThan(0);
    for (const [i, p] of [a, b].entries()) {
      const expected = 1000 + Number(rows[i].rating_delta);
      expect(rows[i].rating_after).toBe(expected);
      expect(rows[i].rating_points).toBe(expected);
      await p.reload();
      await expect(p.getByText(final)).toBeVisible();
      const again = await p.request.get('/api/auth/me');
      expect((await again.json()).online).toMatchObject({
        ratingPoints: expected,
        matchesPlayed: 1,
      });
    }
    expect(readDatabase('duel', roomCode, String(seed))).toEqual(rows);
  } finally {
    await Promise.all([desktop.close(), mobile.close()]);
  }
});
