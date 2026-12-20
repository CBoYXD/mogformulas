import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerBotState,
  botBattleView,
  createBotState,
  tickBotState,
} from './botDuel';

test('bot duel runs cleanly across blitz, duel, and battle without login or server', () => {
  const base = { topic: 'all' as const, difficulty: 'medium' as const, playerName: 'Ви', playerRating: 1000 };

  // Blitz: 60 s shared timer, +1 per correct, instant next question
  let blitz = createBotState({ ...base, format: 'blitz' }, 0, 123);
  const firstQ = botBattleView(blitz, 0);
  assert.equal(firstQ.format, 'blitz');
  assert.ok(firstQ.blitz);
  const q0 = blitz.deck[0];
  blitz = answerBotState(blitz, q0.correctId, 1000);
  assert.equal(blitz.youScore, 1);
  assert.equal(blitz.blitzYouIndex, 1);
  assert.equal(blitz.blitzLast?.correct, true);
  blitz = tickBotState(blitz, 61_000);
  assert.equal(blitz.finished, true);
  assert.equal(botBattleView(blitz, 61_000).status, 'finished');

  // Duel: synchronous round closes when both answer or deadline expires
  let duel = createBotState({ ...base, format: 'duel' }, 0, 456);
  duel = answerBotState(duel, duel.deck[0].correctId, 1200);
  duel = tickBotState(duel, 15_000);
  assert.ok(duel.revealUntil !== null);
  assert.equal(duel.youScore, 100);
  duel = tickBotState(duel, duel.revealUntil! + 10);
  assert.equal(duel.roundIndex, 1);

  // Battle: 5 HP format
  const battle = createBotState({ ...base, format: 'battle' }, 0, 789);
  assert.equal(botBattleView(battle, 0).format, 'battle');
  assert.equal(battle.deck.length, 12);
});
