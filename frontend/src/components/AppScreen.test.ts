import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveJoinCodeAction, type JoinCodeRefs } from './AppScreen';

test('#duels/join/CODE prompts guest once, then joins room after auth and socket open', () => {
  const refs: JoinCodeRefs = { joinedCode: null, promptedSignInCode: null };

  // Unauthenticated guest visits #duels/join/AB12 -> opens sign-in once, does not mark joined.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', false, 'closed'), 'open-sign-in');
  assert.equal(refs.promptedSignInCode, 'AB12');
  assert.equal(refs.joinedCode, null);

  // Re-render while still unauthenticated does not re-open sign-in.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', false, 'closed'), 'noop');
  assert.equal(refs.joinedCode, null);

  // User completes sign-in while socket is still connecting -> waits for open socket.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', true, 'connecting'), 'noop');
  assert.equal(refs.promptedSignInCode, null);
  assert.equal(refs.joinedCode, null);

  // Socket opens -> joins room once and records joinedCode.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', true, 'open'), 'join-room');
  assert.equal(refs.joinedCode, 'AB12');

  // Subsequent renders with the same code do not join twice.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', true, 'open'), 'noop');

  // Clearing joinCode (after navigating to #duels) resets refs cleanly.
  assert.equal(resolveJoinCodeAction(refs, undefined, true, 'open'), 'noop');
  assert.equal(refs.joinedCode, null);
  assert.equal(refs.promptedSignInCode, null);

  // Navigating to #duels/join/AB12 again joins cleanly.
  assert.equal(resolveJoinCodeAction(refs, 'AB12', true, 'open'), 'join-room');
  assert.equal(refs.joinedCode, 'AB12');
});

test('#duels/join/CODE resets refs when switching to a different room code', () => {
  const refs: JoinCodeRefs = { joinedCode: null, promptedSignInCode: null };

  assert.equal(resolveJoinCodeAction(refs, 'ROOM1', false, 'closed'), 'open-sign-in');
  assert.equal(resolveJoinCodeAction(refs, 'ROOM2', false, 'closed'), 'open-sign-in');
  assert.equal(refs.promptedSignInCode, 'ROOM2');

  assert.equal(resolveJoinCodeAction(refs, 'ROOM2', true, 'open'), 'join-room');
  assert.equal(refs.joinedCode, 'ROOM2');

  assert.equal(resolveJoinCodeAction(refs, 'ROOM3', true, 'open'), 'join-room');
  assert.equal(refs.joinedCode, 'ROOM3');
});
