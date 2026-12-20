import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { account, authenticate, assertFits, readDatabase, signOut } from './accounts';
import type { BattleView, ServerFrame } from '../src/types/battle';
import type { Comparison, FriendList, Recording, Season } from '../src/types/competition';

async function register(page: Page, name: string) {
  const tag = randomUUID().slice(0, 8);
  const username = 'test_' + tag;
  const callsign = name + ' ' + tag;
  const response = await page.request.post('/api/auth/register', {
    data: { username, callsign, password: randomUUID() },
  });
  expect(response.ok()).toBe(true);
  return { username, callsign, uid: String((await response.json()).uid) };
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

test('mobile reference search, topic flashcards and an interactive signed motion graph', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/#curriculum');
  await page.getByRole('searchbox').fill('косинус подвійного кута');
  await expect(page.getByText('Знайдено формул: 3')).toBeVisible();
  await button(page, '9 кл').click();
  await expect(page.getByText('Знайдено формул: 0')).toBeVisible();
  await button(page, '10 кл').click();
  await expect(page.getByText('Знайдено формул: 3')).toBeVisible();
  await assertFits(page);
  await button(page, 'Очистити пошук').click();
  await page.getByRole('group', { name: 'Клас' }).getByText('Усі').click();
  await page.getByRole('button', { name: 'Довідник і картки' }).first().click();
  await button(page, 'Флешкартки').click();
  await page.getByText('Згадайте формулу').click();
  await button(page, 'Пам’ятаю формулу').click();
  await expect(page.getByText(/Картка 2 із/)).toBeVisible();
  await assertFits(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/#courses/phy-kin/lesson/motion/explain');
  const lab = page.getByLabel('Інтерактивна модель');
  await expect(lab.getByText('24 м', { exact: true })).toBeVisible();
  await lab.getByRole('slider', { name: 'Прискорення' }).press('Home');
  await expect(lab.getByText('−8 м', { exact: true })).toBeVisible();
  await assertFits(page);
});

test('real queue cancellation and private waiting room survive a reload without changing legacy frames', async ({
  page,
}) => {
  await register(page, 'Гравець');
  const sent: { type: string }[] = [];
  page.on('websocket', (socket) => {
    if (socket.url().endsWith('/ws/team'))
      socket.on('framesent', (event) => sent.push(JSON.parse(event.payload.toString())));
  });
  await page.goto('/#duels');
  await page.getByRole('button', { name: /Знайти суперника/ }).click();
  await button(page, 'Скасувати пошук').click();
  await button(page, 'Створити кімнату').click();
  const room = page.getByText(/^Кімната [A-Z0-9]{6}/);
  await expect(room).toBeVisible();
  await expect(button(page, 'Скопіювати код')).toBeVisible();
  const code = (await room.innerText()).split(' ')[1];
  await page.reload();
  await expect(room).toContainText(code);
  await button(page, 'Покинути кімнату').click();
  await expect(button(page, 'Створити кімнату')).toBeEnabled();
  const standard = { format: 'duel', mode: 'classic', topic: 'all', difficulty: 'medium' };
  await expect.poll(() => sent.map((frame) => frame.type)).toContain('leave_room');
  expect(sent.filter((frame) => frame.type !== 'hello' && frame.type !== 'resume')).toEqual([
    { type: 'queue_join', ...standard },
    { type: 'queue_leave' },
    { type: 'create_room', ...standard },
    { type: 'leave_room' },
  ]);
  await page.reload();
  await expect(button(page, 'Створити кімнату')).toBeEnabled();
  expect(sent.at(-1)?.type).toBe('hello');
});

async function read<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get('/api/competition/' + path);
  expect(response.ok()).toBe(true);
  return response.json();
}

/** Observe the server's real question order and verify it on playback. Never inject frames. */
function snapshots(page: Page) {
  const list: BattleView[] = [];
  page.on('websocket', (socket) => {
    if (socket.url().endsWith('/ws/team'))
      socket.on('framereceived', (event) => {
        const frame: ServerFrame = JSON.parse(event.payload.toString());
        if (frame.type === 'battle' && frame.battle) list.push(frame.battle);
      });
  });
  return list;
}

async function makeFriends(first: Page, other: Page) {
  const [one, two] = await Promise.all([register(first, 'Штурман'), register(other, 'Ліра')]);
  await first.goto('/#duels/friends');
  await first.getByLabel('Логін друга').fill(two.username);
  await button(first, 'Запросити').click();
  await expect(first.getByText('Запит надіслано.')).toBeVisible();
  await other.goto('/#duels/friends');
  await button(other, 'Прийняти').click();
  await expect(other.getByRole('heading', { name: 'Ви та ' + one.callsign })).toBeVisible();
  await button(first, 'Оновити запити').click();
  await expect(first.getByRole('heading', { name: 'Ви та ' + two.callsign })).toBeVisible();
  return { one, two };
}

async function joinFriend(host: Page, guest: Page, entry: 'play' | 'room' = 'play') {
  const room = host.getByText(/^Кімната [A-Z0-9]{6}/);
  await expect(room).toBeVisible();
  const code = (await room.innerText()).split(' ')[1];
  await guest.getByTestId('duel-page-' + entry).click();
  await guest.getByLabel('Код кімнати від друга').fill(code);
  await button(guest, 'Приєднатися').click();
  await expect(guest.getByText(/^Кімната [A-Z0-9]{6}/)).toContainText(code);
  await Promise.all([button(host, 'Я готовий').click(), button(guest, 'Я готовий').click()]);
}

function choice(page: Page, round: number, index = 0) {
  return page
    .locator('main[data-round="' + round + '"]')
    .getByTestId('battle-choice')
    .nth(index);
}

async function answerTogether(first: Page, other: Page, rounds: number) {
  for (let n = 1; n <= rounds; n++) {
    await Promise.all([choice(first, n).click(), choice(other, n, 1).click()]);
  }
  for (const page of [first, other])
    await expect(page.locator('main[data-status="finished"]')).toBeVisible();
}

async function returnToLobby(...players: Page[]) {
  await Promise.all(players.map((page) => button(page, 'Назад до лобі').click()));
  for (const page of players) await expect(page.getByTestId('duel-page-play')).toBeVisible();
}

async function chooseWeakness(page: Page, extra: string) {
  await button(page, 'Обрати формули').click();
  await page.getByTestId('choose-m-fsu-1').click();
  await page.getByTestId('choose-' + extra).click();
  const save = button(page, 'Зберегти для дуелей · 2');
  await expect(save).toBeEnabled();
  expect((await read<FriendList>(page, 'friends')).weakFormulaIds).toEqual([]);
  await save.click();
  await expect(page.getByText('Список оновлено.')).toBeVisible();
  expect((await read<FriendList>(page, 'friends')).weakFormulaIds.sort()).toEqual([
    'm-fsu-1',
    extra,
  ]);
}

test('friends can train on shared weaknesses and exact custom decks without affecting ranked standings', async ({
  page,
  browser,
  baseURL,
}) => {
  const friend = await browser.newPage({ baseURL, viewport: { width: 360, height: 780 } });
  const events = snapshots(page);
  const { one, two } = await makeFriends(page, friend);
  await Promise.all([chooseWeakness(page, 'm-fsu-2'), chooseWeakness(friend, 'm-fsu-3')]);
  await assertFits(friend);
  await button(page, 'Оновити порівняння').click();
  await expect(page.getByText('Спільних формул · 1')).toBeVisible();
  await page.getByLabel('Секунд на раунд').fill('12');
  await button(page, 'Створити дуель на слабких місцях').click();
  await joinFriend(page, friend);
  await answerTogether(page, friend, 1);
  expect(events.at(-1)?.settings).toEqual({
    kind: 'weakness',
    seconds: 12,
    rounds: 1,
    formulaIds: ['m-fsu-1'],
    ranked: false,
  });
  await expect(page.getByText('Тренування завершено. Рейтинг не змінився.')).toBeVisible();
  await returnToLobby(page, friend);
  await page.getByTestId('duel-page-room').click();
  await expect(page).toHaveURL(/#duels\/room$/);
  await page
    .getByRole('searchbox', { name: 'Пошук у списку формул' })
    .fill('косинус подвійного кута');
  const chosen = ['m-trig-a8', 'm-trig-a9', 'm-trig-a29'];
  for (const id of chosen) await page.getByTestId('choose-' + id).click();
  const create = button(page, 'Створити власну кімнату');
  await page.getByLabel('Раунди', { exact: true }).fill('4');
  await expect(create).toBeDisabled();
  await page.getByLabel('Раунди', { exact: true }).fill('2');
  await page.getByLabel('Секунд на раунд').fill('4');
  await expect(create).toBeDisabled();
  await page.getByLabel('Секунд на раунд').fill('9');
  await create.click();
  await joinFriend(page, friend, 'room');
  await expect(friend.getByText(/Раундів · 2. Час на відповідь · 9 с/)).toBeVisible();
  await answerTogether(page, friend, 2);
  const last = events.at(-1);
  expect(last?.settings).toMatchObject({ kind: 'custom', seconds: 9, rounds: 2, ranked: false });
  const deck = last?.settings?.formulaIds ?? [];
  expect(new Set(deck).size).toBe(2);
  expect(deck.every((id) => chosen.includes(id))).toBe(true);
  expect(last?.reviews?.map((r) => r.formulaId).sort()).toEqual([...deck].sort());
  const progress = () =>
    page.evaluate((uid) => {
      const key =
        'formularium_srs_v1' +
        (localStorage.getItem('mogformulas.learning.legacyOwner') === uid ? '' : '.' + uid);
      const records = JSON.parse(localStorage.getItem(key) ?? '{}');
      return Object.fromEntries(
        Object.entries(records).map(([id, entry]) => {
          const item = entry as { correctCount: number; wrongCount: number };
          return [id, item.correctCount + item.wrongCount];
        }),
      );
    }, one.uid);
  const expected = Object.fromEntries(['m-fsu-1', ...deck].map((id) => [id, 1]));
  await expect.poll(progress).toEqual(expected);
  await page.reload();
  await expect(page.locator('main[data-kind="custom"][data-status="finished"]')).toBeVisible();
  expect(events.at(-1)?.settings).toEqual(last?.settings);
  expect(await progress()).toEqual(expected);
  // Both practice matches are saved for head-to-head history. Fresh practice-only
  // accounts must have no online_ratings row and no rating delta.
  for (const kind of ['weakness', 'custom']) {
    const view = events.find(
      (match) => match.status === 'finished' && match.settings?.kind === kind,
    )!;
    const rows = readDatabase('duel', view.roomCode, String(view.seed));
    expect(rows.map((row) => row.user_id).sort()).toEqual([one.uid, two.uid].sort());
    for (const row of rows)
      expect(row).toMatchObject({
        rating_delta: 0,
        rating_after: 1000,
        matches_played: null,
        rating_points: null,
      });
  }
  const comparison = await read<Comparison>(page, 'friends/' + two.uid);
  expect(comparison.history.map((match) => [match.mode, match.delta])).toEqual([
    ['custom', 0],
    ['weakness', 0],
  ]);
  expect(comparison.topics.find((t) => t.topic === 'trigonometry')?.mine.answered).toBe(2);
  expect(comparison.them.wins + comparison.me.wins + comparison.draws).toBe(2);
  for (const player of [page, friend]) {
    const profile = await (await player.request.get('/api/auth/me')).json();
    expect(profile.online).toMatchObject({ matchesPlayed: 0, ratingPoints: 1000 });
    expect((await read<Season>(player, 'season')).me).toBeNull();
  }
  await returnToLobby(page, friend);
  await friend.getByTestId('duel-page-friends').click();
  await expect(friend.getByText('Тригонометрія', { exact: true })).toBeVisible();
  await expect(friend.getByText('Без ELO', { exact: true })).toHaveCount(2);
  await assertFits(friend);
  await button(friend, 'Обрати формули').click();
  await button(friend, 'Відкликати список').click();
  await expect(friend.getByText('Список видалено.')).toBeVisible();
  expect((await read<FriendList>(friend, 'friends')).weakFormulaIds).toEqual([]);
  await friend.getByText('Видалити зі списку друзів').click();
  await button(friend, 'Підтвердити видалення').click();
  await expect(friend.getByText('Дружбу припинено.')).toBeVisible();
  expect((await page.request.get('/api/competition/friends/' + two.uid)).status()).toBe(404);
  await friend.close();
});

test('a shared recording repeats a real friend’s questions and score without another ranked match', async ({
  page,
  browser,
  baseURL,
}) => {
  // The ordinary server runs two eight-round matches, each with 3 seconds of reveal per round.
  test.setTimeout(105_000);
  const friend = await browser.newPage({ baseURL });
  const events = snapshots(page);
  const { two } = await makeFriends(page, friend);
  await page.getByTestId('duel-page-play').click();
  await page.getByTestId('world-card-classic').click();
  await page.getByTestId('duel-topic-trigonometry').click();
  await button(page, 'Створити кімнату').click();
  await joinFriend(page, friend);
  await answerTogether(page, friend, 8);
  const finished = events.at(-1)!;
  const ledger = readDatabase('duel', finished.roomCode, String(finished.seed)).sort((a, b) =>
    String(a.user_id).localeCompare(String(b.user_id)),
  );
  expect(ledger).toHaveLength(2);
  const recorded = finished.result?.seats.find(
    (seat) => seat.seatIndex !== finished.youSeatIndex,
  )?.score;
  expect(recorded).toBeDefined();
  const original = events.filter(
    (event) => event.status === 'playing' && event.round && !event.round.revealed,
  );
  const summary = await read<Comparison>(page, 'friends/' + two.uid);
  expect(summary.recordings).toEqual([]);
  expect(summary.history).toHaveLength(1);
  await button(friend, 'Мої записи').click();
  await button(friend, 'Відкрити друзям').click();
  await expect(friend.getByText('Запис доступний друзям.')).toBeVisible();
  const published = await read<{ recordings: Recording[] }>(friend, 'recordings');
  expect(published.recordings).toMatchObject([{ rounds: 8, shared: true, score: recorded }]);
  await button(page, 'Мої записи').click();
  await button(page, 'Зіграти з привидом').click();
  for (let i = 1; i <= 8; i++) {
    const scene = page.locator('main[data-round="' + i + '"]');
    await expect(scene.getByTestId('ghost-playback')).toHaveAttribute('data-answered', 'true');
    const current = events.at(-1)?.round;
    const source = original.find((match) => match.round?.index === i - 1)?.round;
    expect(current?.stem).toBe(source?.stem);
    expect(current?.choices.map((option) => option.label)).toEqual(
      source?.choices.map((option) => option.label),
    );
    expect(current?.id).not.toEqual(source?.id);
    expect(current?.correctChoiceId).toBeNull();
    await choice(page, i).click();
  }
  await expect(page.locator('main[data-kind="ghost"][data-status="finished"]')).toBeVisible();
  await expect(page.getByTestId('opponent-score')).toHaveText(String(recorded));
  expect(await page.evaluate(() => sessionStorage.getItem('formulariumBattleResume'))).toBeNull();
  const playback = events.at(-1)!;
  expect(readDatabase('duel', playback.roomCode, String(playback.seed))).toEqual([]);
  expect(
    readDatabase('duel', finished.roomCode, String(finished.seed)).sort((a, b) =>
      String(a.user_id).localeCompare(String(b.user_id)),
    ),
  ).toEqual(ledger);
  expect((await read<Comparison>(page, 'friends/' + two.uid)).history).toEqual(summary.history);
  await returnToLobby(page);
  await page.getByTestId('duel-page-season').click();
  const season = await read<Season>(page, 'season');
  expect(season.me).toMatchObject({ matches: 1, points: 1000 + summary.history[0].delta });
  await expect(page.getByText(two.callsign, { exact: true })).toBeVisible();
  await expect(page.getByText('Гросмейстер', { exact: true }).first()).toBeVisible();
  await button(page, 'Попередній сезон').click();
  await expect(button(page, 'Наступний сезон')).toBeEnabled();
  await button(page, 'Наступний сезон').click();
  await expect(page.getByText(two.callsign, { exact: true })).toBeVisible();
  await button(friend, 'Закрити доступ').click();
  await expect(friend.getByText('Доступ закрито.')).toBeVisible();
  expect((await read<Comparison>(page, 'friends/' + two.uid)).recordings).toEqual([]);
  await friend.close();
});

test('the mobile light room picker fits the whole catalog and keeps its selection across pages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await register(page, 'Орися');
  await page.goto('/#duels/room');
  await button(page, 'Увімкнути світлу тему').click();
  const cards = page.getByRole('checkbox');
  await button(page, 'Обрати формули').click();
  await expect(cards.first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const seen = new Set<string>();
  const next = button(page, 'Наступна сторінка');
  for (let index = 0; index < 52; index++) {
    await expect(page.getByText(index + 1 + ' / 52', { exact: true })).toBeVisible();
    const options = await cards.evaluateAll((items) =>
      items.map((element) => ({
        id: element.getAttribute('data-testid'),
        overflow: element.scrollWidth > element.clientWidth + 1,
        clipped: [...element.querySelectorAll('[data-formula-segment]')].some(
          (node) => node.scrollWidth > node.clientWidth + 1,
        ),
        broken: !!element.querySelector('.katex-error'),
      })),
    );
    expect(options.filter((item) => item.overflow || item.clipped || item.broken)).toEqual([]);
    for (const option of options) seen.add(option.id!);
    if (!index) await page.getByTestId('choose-m-fsu-1').click();
    if (index < 51) await next.click();
  }
  expect(seen.size).toBe(616);
  await expect(next).toBeDisabled();
  await button(page, 'Лише обрані · 1').click();
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId('choose-m-fsu-1')).toBeChecked();
  await button(page, 'До правил · обрано 1').click();
  await expect(button(page, 'Створити власну кімнату')).toBeInViewport();
  await assertFits(page);
});

test('guests may browse seasons without requesting another player’s friends, deck or recordings', async ({
  page,
}) => {
  const reads: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/competition/')) reads.push(url.pathname);
  });
  await page.goto('/#duels/season');
  await expect(page.getByRole('heading', { name: 'Таблиця сезону' })).toBeVisible();
  for (const target of ['ghost', 'friends', 'room']) {
    await page.getByTestId('duel-page-' + target).click();
    await expect(
      page.getByText('Увійдіть, щоб змагатися з друзями та створювати власні кімнати.'),
    ).toBeVisible();
  }
  expect(new Set(reads)).toEqual(new Set(['/api/competition/season']));
});

test('signing into a second profile removes the first profile’s rivals and shared selections', async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newPage({ baseURL });
  const { two } = await makeFriends(page, other);
  await chooseWeakness(page, 'm-fsu-2');
  await expect(page.getByRole('heading', { name: 'Мої слабкі місця · 2' })).toBeVisible();
  await signOut(page);
  await expect(page.getByText(two.callsign, { exact: true })).toHaveCount(0);
  await authenticate(page, account('Софія'));
  await page.getByTestId('duel-page-friends').click();
  await expect(page.getByRole('heading', { name: 'Мої друзі · 0' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Мої слабкі місця · 0' })).toBeVisible();
  await expect(page.getByText(two.callsign, { exact: true })).toHaveCount(0);
  expect((await page.request.get('/api/competition/friends/' + two.uid)).status()).toBe(404);
  await other.close();
});
