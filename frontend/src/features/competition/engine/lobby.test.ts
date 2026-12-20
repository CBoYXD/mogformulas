import test from 'node:test';
import assert from 'node:assert/strict';
import { afterCommand, disconnect, emptyLobby, receive, type LobbyState } from './lobby';
import { battleActions } from './commands';
import type { BattleQueue, ClientFrame } from '../../../types/battle';

const held = { firstAfterHello: true, connection: 'open' } as const;
const ticket = { roomCode: 'ABCDEF', seed: 74 };
const queue: BattleQueue = { format: 'duel', expiresInMs: 90_000, serverNow: 123 };

test('only the first empty state after hello sends a resume, a deferred leave takes priority', () => {
  const opening: LobbyState = { ...emptyLobby(), ...held };
  const welcome = receive(opening, { type: 'welcome', callsign: 'Раз' }, 0, ticket);
  assert.equal(welcome.next, opening);
  const resumed = receive(opening, { type: 'battle', battle: null }, 5, ticket);
  assert.deepEqual(resumed.send, { type: 'resume', ...ticket });
  assert.equal(receive(resumed.next, { type: 'battle', battle: null }, 6, ticket).send, undefined);
  const dropped = afterCommand(opening, { type: 'leave_room' }, false);
  const left = receive(dropped, { type: 'queue', queue }, 5, ticket);
  assert.deepEqual(left.send, { type: 'leave_room' });
  assert.equal(left.next.queue, null);
  assert.equal(left.next.pendingLeave, false);
  assert.equal(receive(left.next, { type: 'queue', queue: null }, 6, ticket).send, undefined);
});

test('an interrupted search is different from cancellation or expiration', () => {
  const active = receive(emptyLobby(), { type: 'queue', queue }, 42, null).next;
  assert.equal(active.syncedAt, 42);
  assert.equal(disconnect(active, 1006).queueNotice, 'interrupted');
  assert.equal(disconnect(active, 1006).connection, 'reconnecting');
  assert.equal(disconnect(active, 4000).connection, 'closed');
  assert.equal(disconnect(active, 1008).connection, 'closed');
  assert.equal(afterCommand(active, { type: 'queue_leave' }, true).queueNotice, null);
  const expired = receive(active, { type: 'queue', queue: null, reason: 'expired' }, 55, null).next;
  assert.equal(expired.queueNotice, 'expired');
  assert.equal(
    afterCommand(expired, { type: 'queue_join', format: 'duel' }, true).queueNotice,
    null,
  );
  assert.ok(afterCommand(expired, { type: 'join_room', roomCode: 'ABCDEF' }, false).error);
});

test('only explicitly configured rooms carry settings, and ghost commands carry a recording id', () => {
  const frames: ClientFrame[] = [];
  const actions = battleActions((f) => frames.push(JSON.parse(JSON.stringify(f))));
  actions.createRoom('race');
  actions.createRoom('duel', 'classic', 'formulas', 'medium', {
    kind: 'custom',
    seconds: 10,
    rounds: 1,
    formulaIds: ['a'],
  });
  actions.playGhost('saved');
  assert.deepEqual(frames, [
    { type: 'create_room', format: 'race' },
    {
      type: 'create_room',
      format: 'duel',
      mode: 'classic',
      topic: 'formulas',
      difficulty: 'medium',
      settings: { kind: 'custom', seconds: 10, rounds: 1, formulaIds: ['a'] },
    },
    { type: 'play_ghost', recordingId: 'saved' },
  ]);
});

test('all live commands send identifiers and intentions, never local scores or timer estimates', () => {
  const actual: ClientFrame[] = [];
  const command = battleActions((frame) => actual.push(frame));
  command.queueJoin('battle', 'sapper', 'mechanics', 'hard');
  command.queueLeave();
  command.joinRoom('A2B3C4');
  command.switchTeam('omega');
  command.setReady(true);
  command.requestHint('question');
  command.submitAnswer('question', 'option');
  command.collectLoot('wave', 'drop');
  command.retrySettlement();
  command.leaveRoom();
  assert.deepEqual(actual, [
    {
      type: 'queue_join',
      format: 'battle',
      mode: 'sapper',
      topic: 'mechanics',
      difficulty: 'hard',
    },
    { type: 'queue_leave' },
    { type: 'join_room', roomCode: 'A2B3C4' },
    { type: 'switch_team', team: 'omega' },
    { type: 'set_ready', ready: true },
    { type: 'use_hint', roundId: 'question' },
    { type: 'submit_answer', roundId: 'question', choiceId: 'option' },
    { type: 'collect_loot', waveId: 'wave', dropId: 'drop' },
    { type: 'retry_settlement' },
    { type: 'leave_room' },
  ]);
});
