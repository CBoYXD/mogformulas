import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BattleRound, BattleView } from '../../types/battle';
import { describeBattle } from './battlePresenter';
import { ThemedRound } from './ThemedRound';

function render(
  overrides: Partial<BattleView> = {},
  round: Partial<BattleRound> = {},
  remaining = 10000,
) {
  const battle: BattleView = {
    roomCode: 'ABCDEF',
    seed: 123,
    format: 'duel',
    mode: 'treasure',
    origin: 'friend',
    topic: 'math',
    difficulty: 'medium',
    status: 'playing',
    cancelReason: null,
    settleRetryable: false,
    result: null,
    deadlineInMs: null,
    serverNow: 0,
    youSeatIndex: 0,
    seats: ['Анна', 'Антон'].map((callsign, seatIndex) => ({
      callsign,
      seatIndex,
      teamId: seatIndex ? 'omega' : 'alpha',
      tierKey: 'novice',
      tierName: 'Новачок',
      ratingPoints: 800,
      ready: true,
      connected: true,
      isHost: seatIndex === 0,
      isYou: seatIndex === 0,
      score: seatIndex + 2,
    })),
    teams: [],
    round: {
      index: 2,
      total: 8,
      id: 'q3',
      stem: 'Обчисліть $x^2$ для x = 2.',
      choices: ['$1$', '$2$', '$3$', '$4$'].map((label, i) => ({ id: 'c' + i, label })),
      deadlineInMs: 15000,
      revealed: false,
      myChoiceId: null,
      correctChoiceId: null,
      seatAnswers: [],
      ...round,
    },
    ...overrides,
  };
  const noop = () => {};
  return renderToStaticMarkup(
    <ThemedRound
      battle={battle}
      screen={describeBattle(battle, 'open', remaining)}
      pick={noop}
      actions={{ requestHint: noop, leaveRoom: noop }}
      error={null}
    />,
  );
}

test('themed rounds use four labelled buttons and readable typeset expressions without a canvas', () => {
  for (const mode of ['treasure', 'sapper', 'terminal'] as const) {
    const html = render({ mode });
    assert.equal(html.match(/data-testid="battle-choice"/g)?.length, 4);
    assert.equal(html.match(/data-state="idle"/g)?.length, 4);
    assert.equal(html.match(/class="katex-mathml"/g)?.length, 5);
    assert.match(html, /role="timer"/);
    assert.match(html, /data-testid="use-hint"/);
    assert.doesNotMatch(html, /<canvas|class="mg-prize"/);
  }
  assert.equal(render({ mode: 'classic' }), '');
  assert.equal(render({ round: null }), '');
});

test('scenes display server exclusions and lock after timeout or selection', () => {
  const hinted = render({}, { excludedChoiceId: 'c2' });
  assert.match(hinted, /Виключено підказкою/);
  assert.match(hinted, /data-testid="use-hint"[^>]+disabled/);
  assert.equal(hinted.match(/data-state="idle"/g)?.length, 3);
  const expired = render({}, {}, 0);
  assert.equal(expired.match(/data-testid="battle-choice"[^>]+disabled/g)?.length, 4);
  assert.match(expired, /Час минув/);
  const picked = render({}, { myChoiceId: 'c3' });
  assert.match(picked, /data-state="picked"/);
  assert.doesNotMatch(picked, /class="mg-prize"|data-state="correct"/);
});

test('treasure flies only on a revealed correct answer from the local player', () => {
  const answer = { revealed: true, correctChoiceId: 'c3' };
  const win = render({}, { ...answer, myChoiceId: 'c3' });
  assert.match(win, /class="mg-prize"/);
  assert.match(win, /Правильно: ваша відповідь/);
  const loss = render({}, { ...answer, myChoiceId: 'c0' });
  assert.match(loss, /data-state="wrong"/);
  assert.match(loss, /Правильна відповідь/);
  assert.doesNotMatch(loss, /class="mg-prize"/);
  assert.doesNotMatch(render({}, answer), /class="mg-prize"/);
});

test('format controls match the rules of the classic server-backed duel', () => {
  const hearts = render({ format: 'battle' });
  assert.match(hearts, /Життів — 2 із 5/);
  assert.match(hearts, /Життів — 3 із 5/);
  assert.match(render({ format: 'race' }), / \/ 15/);
  for (const format of ['race', 'battle', 'sudden', null] as const)
    assert.doesNotMatch(render({ format }), /data-testid="use-hint"/);
});
