import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewRecord } from '../../../engine/progress/review';
import { stageOf } from '../../memory/engine/mastery';
import { grade, type Attempt } from './grade';
import { chooseTile, emptyBoard } from './pairs';
import { startSession, transition, type Intent } from './session';
import { createPlan, initialSettings } from './tasks';

function rememberAttempt(a: Attempt) {
  return reviewRecord(
    undefined,
    a.card.id,
    a.correct,
    a.ms,
    { ...a, kind: a.mode },
    9000,
    a.evidence,
  );
}

test('a memory preview cannot earn credit, and only time after hiding counts', () => {
  const settings = initialSettings('missing', 'phy-media');
  const plan = createPlan('missing', settings, 2, {}, [])!;
  const task = plan.tasks[0];
  assert.ok(task.mode === 'missing');
  const initial = startSession(plan, 100);
  const submit: Intent = {
    type: 'submit',
    input: { type: 'blocks', selected: [task.tiles.indexOf(task.parts[task.gaps[0]])] },
  };
  assert.equal(initial.phase, 'preview');
  assert.equal(transition(initial, 0, submit, 4000), initial);
  assert.equal(transition(initial, 0, { type: 'timeout' }, 4099), initial);
  assert.equal(transition(initial, 0, { type: 'hide' }, 500).since, 500);
  const hidden = transition(initial, 0, { type: 'timeout' }, 4100);
  assert.equal(hidden.phase, 'solving');
  assert.equal(transition(hidden, 0, { type: 'timeout' }, 4101), hidden);
  const result = transition(hidden, 0, submit, 4590);
  assert.equal(result.feedback[0].correct, true);
  assert.equal(result.feedback[0].ms, 490);
  assert.equal(stageOf(rememberAttempt(result.feedback[0])), 2);
  assert.equal(result.feedback[0].evidence.session, undefined);
  const next = transition(result, 0, { type: 'next' }, 5000);
  assert.equal(next.phase, 'preview');
  assert.equal(next.step, 1);
  assert.equal(next.deadline, 9000);
  assert.equal(transition(next, 0, { type: 'timeout' }, 9000), next);
});

test('only independent construction certifies recall, with at most one report per step', () => {
  const plan = createPlan('builder', initialSettings('builder'), 3, {}, [], 'm-trig-a8')!;
  const task = plan.tasks[0];
  assert.ok(task.mode === 'builder');
  assert.deepEqual(task.parts, ['\\cos 2\\alpha', '=', '\\cos^2\\alpha', '-', '\\sin^2\\alpha']);
  const start = startSession(plan, 10);
  assert.equal(start.phase, 'solving');
  const submit: Intent = {
    type: 'submit',
    input: { type: 'blocks', selected: task.parts.map((p) => task.tiles.indexOf(p)) },
  };
  assert.equal(transition(start, 0, submit, 9), start);
  assert.equal(
    transition(start, 0, { type: 'submit', input: { type: 'blocks', selected: [] } }, 20),
    start,
  );
  const clean = transition(start, 0, submit, 1200);
  assert.equal(stageOf(rememberAttempt(clean.feedback[0])), 3);
  assert.equal(transition(clean, 0, submit, 1250), clean);
  assert.equal(transition(clean, 0, { type: 'hint' }, 1270), clean);
  const finished = transition(clean, 0, { type: 'next' }, 1300);
  assert.equal(finished.phase, 'finished');
  assert.equal(transition(finished, 0, submit, 1340), finished);
  const hint = transition(start, 0, { type: 'hint' }, 100);
  assert.equal(transition(hint, 0, { type: 'hint' }, 110), hint);
  const assisted = transition(hint, 0, submit, 1200);
  assert.equal(assisted.feedback[0].correct, true);
  assert.equal(assisted.feedback[0].evidence.hinted, true);
  assert.equal(stageOf(rememberAttempt(assisted.feedback[0])), 0);
  assert.equal(start.history.length, 0);
});

test('the truth deadline is exclusive even if the timeout and the answer arrive together', () => {
  const settings = initialSettings('truth');
  const plan = createPlan('truth', settings, 20, {}, [], 'p-med-1')!;
  const task = plan.tasks[0];
  assert.ok(task.mode === 'truth');
  const start = startSession(plan, 100);
  const answer: Intent = { type: 'submit', input: { type: 'truth', selected: task.genuine } };
  const deadline = start.deadline!;
  assert.equal(transition(start, 0, { type: 'timeout' }, deadline - 1), start);
  const justInTime = transition(start, 0, answer, deadline - 1);
  assert.ok(justInTime.feedback[0].correct);
  assert.equal(transition(justInTime, 0, { type: 'timeout' }, deadline), justInTime);
  const late = transition(start, 0, answer, deadline);
  const background = transition(start, 0, { type: 'timeout' }, deadline + 60000);
  assert.deepEqual(late, background);
  assert.equal(late.durationMs, settings.truthMs);
  assert.equal(late.feedback[0].correct, false);
  assert.equal(late.feedback[0].answer, 'Час вичерпано');
  assert.equal(rememberAttempt(late.feedback[0]).lastMistake?.promptLatex, task.shown);
  assert.equal(transition(late, 0, answer, deadline + 1), late);
  const untimed = startSession(
    createPlan('truth', { ...settings, truthMs: 0 }, 20, {}, [], 'p-med-1')!,
    100,
  );
  assert.equal(transition(untimed, 0, { type: 'timeout' }, 1e7), untimed);
  assert.equal(transition(untimed, 0, answer, 1e7).feedback[0].correct, true);
});

test('pairs can be linked from either side, corrected and scored once for the whole board', () => {
  const plan = createPlan('pairs', initialSettings('pairs', 'phy-media'), 121, {}, [])!;
  const task = plan.tasks[0];
  assert.ok(task.mode === 'pairs');
  const start = startSession(plan, 100);
  const empty = emptyBoard(4, 100);
  assert.equal(chooseTile(empty, 'title', 4, 200), empty);
  const incomplete: Intent = { type: 'submit', input: { type: 'pairs', board: empty } };
  assert.equal(transition(start, 0, incomplete, 300), start);
  const order = task.names.map((c) => task.expressions.indexOf(c));
  let board = chooseTile(empty, 'formula', order[0], 200);
  board = chooseTile(board, 'title', 1, 250);
  assert.equal(board.links[1], order[0]);
  board = chooseTile(board, 'title', 0, 260);
  board = chooseTile(board, 'formula', order[0], 300);
  assert.deepEqual(board.links, [order[0], -1, -1, -1]);
  for (let i = 1; i < 4; i++) {
    board = chooseTile(board, 'formula', order[i], 300 + i * 100);
    board = chooseTile(board, 'title', i, 330 + i * 100);
  }
  assert.deepEqual(empty.links, [-1, -1, -1, -1]);
  assert.equal(
    board.intervals.reduce((sum, ms) => sum + ms, 0),
    530,
  );
  const answer: Intent = { type: 'submit', input: { type: 'pairs', board } };
  const result = transition(start, 0, answer, 900);
  assert.equal(result.history.length, 4);
  assert.ok(result.feedback.every((a) => a.correct));
  assert.equal(result.feedback.filter((a) => a.evidence.session).length, 1);
  assert.deepEqual(result.feedback[3].evidence.session, {
    topicId: 'phy-media',
    mode: 'pairs',
    correct: 4,
    total: 4,
    durationMs: 800,
  });
  assert.equal(transition(result, 0, answer, 901), result);
  const duplicate = { ...board, links: [order[0], order[0], ...order.slice(2)] };
  assert.equal(grade(task, { type: 'pairs', board: duplicate }, 200, false), undefined);
  const swapped = { ...board, links: [order[1], order[0], ...order.slice(2)] };
  const misses = grade(task, { type: 'pairs', board: swapped }, 200, false)!;
  assert.equal(misses.filter((a) => !a.correct).length, 2);
  assert.equal(misses[0].evidence.confusedWith, task.names[1].id);
  assert.equal(misses[1].expected, task.names[1].latex);
});

test('a marathon stops on the first error and records the full distance even for a loss', () => {
  const plan = createPlan('marathon', initialSettings('marathon', 'phy-media'), 5, {}, [])!;
  for (const lose of [true, false]) {
    let state = startSession(plan, 0);
    for (let step = 0; step < plan.tasks.length; step++) {
      const task = plan.tasks[step];
      assert.ok(task.mode === 'marathon');
      assert.equal(grade(task, { type: 'choice', index: -1 }, 30, false), undefined);
      const index = lose && step === 1 ? (task.correct + 1) % 4 : task.correct;
      state = transition(
        state,
        step,
        { type: 'submit', input: { type: 'choice', index } },
        step * 1000 + 700,
      );
      assert.equal(state.last, lose ? step === 1 : step === 3);
      if (!state.last) assert.equal(state.feedback[0].evidence.session, undefined);
      state = transition(state, step, { type: 'next' }, step * 1000 + 1000);
      if (state.phase === 'finished') break;
    }
    assert.equal(state.phase, 'finished');
    assert.equal(state.history.length, lose ? 2 : 4);
    assert.deepEqual(state.history.at(-1)!.evidence.session, {
      mode: 'marathon',
      topicId: 'phy-media',
      correct: lose ? 1 : 4,
      total: 4,
      durationMs: lose ? 1400 : 2800,
    });
  }
});

test('mixed sessions do not award a single-topic record', () => {
  const plan = createPlan('reverse', initialSettings('reverse'), 5, {}, [])!;
  assert.equal(plan.topicId, undefined);
  let state = startSession(plan, 0);
  for (const [i, task] of plan.tasks.entries()) {
    assert.ok(task.mode === 'reverse');
    const answer: Intent = { type: 'submit', input: { type: 'choice', index: task.correct } };
    const result = transition(state, i, answer, i + 1);
    assert.equal(result.feedback[0].promptLatex, task.card.latex);
    assert.equal(result.feedback[0].evidence.session, undefined);
    state = transition(result, i, { type: 'next' }, i + 1);
  }
  assert.equal(state.phase, 'finished');
});
