import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BattleTreasure, BattleView as Snapshot } from '../../types/battle';
import { BattleView } from './BattleView';
import { battleMistakes, remainingFor } from './battlePresenter';
import { createDrops } from '../../engine/games/loot';

const noop = () => {};
const actions = {
  queueJoin: noop,
  queueLeave: noop,
  createRoom: noop,
  joinRoom: noop,
  switchTeam: noop,
  setReady: noop,
  leaveRoom: noop,
  requestHint: noop,
  submitAnswer: noop,
  collectLoot: noop,
  retrySettlement: noop,
  playGhost: noop,
};

function match(changes: Partial<BattleTreasure> = {}): Snapshot {
  const treasure: BattleTreasure = {
    deadlineInMs: 83400,
    progress: 1,
    correct: 4,
    answered: 5,
    waves: 1,
    retry: true,
    done: false,
    wave: null,
    ...changes,
  };
  return {
    mode: 'treasure',
    format: 'duel',
    status: 'playing',
    topic: 'integrals',
    difficulty: 'medium',
    roomCode: 'ABCDEF',
    seed: 42,
    origin: 'friend',
    result: null,
    teams: [],
    cancelReason: null,
    youSeatIndex: 0,
    settleRetryable: false,
    deadlineInMs: null,
    serverNow: 900,
    treasure,
    seats: ['Остап', 'Марта'].map((callsign, i) => ({
      seatIndex: i,
      callsign,
      teamId: i ? 'omega' : 'alpha',
      tierKey: 'scholar',
      tierName: 'Знавець',
      ratingPoints: 1000,
      ready: true,
      connected: true,
      isHost: !i,
      isYou: !i,
      score: i ? 80 : 340,
    })),
    round:
      treasure.wave || treasure.done
        ? null
        : {
            index: 5,
            total: 28,
            id: 'round',
            stem: 'Знайдіть $x+2$, якщо $x=0$.',
            choices: [2, 3, 4, 5].map((n) => ({ id: String(n), label: '$' + n + '$' })),
            deadlineInMs: treasure.deadlineInMs,
            revealed: false,
            myChoiceId: null,
            correctChoiceId: null,
            seatAnswers: [],
          },
  };
}

function show(battle: Snapshot, reconnecting = false) {
  return renderToStaticMarkup(
    <BattleView
      battle={battle}
      connection={reconnecting ? 'reconnecting' : 'open'}
      error={null}
      syncedAt={Date.now()}
      actions={actions}
      onReview={noop}
    />,
  );
}

test('each player gets their own question and meter with a common deadline, including during feedback', () => {
  const battle = match();
  const html = show(battle);
  assert.match(html, /Ще одна спроба/);
  assert.match(html, /До збору · 1 із 3/);
  assert.match(html, /Марта/);
  assert.match(html, /340/);
  assert.match(html, /80/);
  assert.equal(html.match(/data-testid="battle-choice"/g)?.length, 4);
  assert.doesNotMatch(html, /use-hint|data-state="correct"|mg-prize|mcf-field/);
  assert.equal(remainingFor(battle, 2400), 81000);
  battle.round = {
    ...battle.round!,
    revealed: true,
    deadlineInMs: 300,
    myChoiceId: '2',
    correctChoiceId: '2',
  };
  assert.equal(remainingFor(battle, 2400), 81000);
  const revealed = show(battle);
  assert.match(revealed, /mg-prize/);
  assert.equal(revealed.match(/data-testid="battle-choice"[^>]+disabled/g)?.length, 4);
  assert.doesNotMatch(show(battle, true), /battle-choice|mcf-field/);
});

test('wave snapshots and early finishes work without a shared round, and reconnect disables input', () => {
  const drops = createDrops(85);
  const wave = { id: 'wave2', drops, boostLeftMs: 0, taken: [drops[0].id], elapsedMs: 500 };
  const battle = match({ wave, waves: 2, progress: 0, retry: false });
  const html = show(battle);
  assert.match(html, /Ловіть скарби/);
  assert.match(html, /mcf-item/);
  assert.doesNotMatch(html, /battle-choice|use-hint|Подвійні бали ще/);
  assert.doesNotMatch(show(battle, true), /battle-choice|mcf-field/);
  assert.match(show(match({ done: true })), /Усі завдання пройдено/);
});

test('retries appear once in the review and distinct problems using the same formula stay separate', () => {
  const battle = match({ done: true });
  const one = { stem: 'Вправа A', given: '3', expected: '2', elapsedMs: 80, formulaId: 'm-int-1' };
  const two = { ...one, stem: 'Вправа Б', given: '0' };
  battle.reviews = [one, two, { ...one, given: '2' }, { ...two, given: '1' }];
  assert.deepEqual(battleMistakes(battle), []);
  battle.status = 'finished';
  assert.deepEqual(battleMistakes(battle), [
    { ...one, corrected: true },
    { ...two, corrected: false, secondChoice: '1' },
  ]);
  const html = show(battle);
  assert.match(html, /Виправлено/);
  assert.match(html, /Друга спроба/);
  assert.match(html, /Повторити невивчені · 1/);
  assert.match(html, /Розбір помилок · 2/);
});
