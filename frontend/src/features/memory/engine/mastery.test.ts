import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORE_FORMULAS,
  getStudyCard,
  STUDY_CARDS,
  studyCardsByTopic,
} from '../../../data/curatedCatalog';
import { reviewRecord, type ReviewKind } from '../../../engine/progress/review';
import { quizCard } from '../../../engine/games/engine';
import { createInitialSrsRecord } from '../../../engine/srs';
import type { SrsRecord } from '../../../types/curriculum';
import {
  betterResult,
  checkpoint,
  DAY,
  frequentMistakes,
  remember,
  stageOf,
  topicRecords,
  type Evidence,
} from './mastery';
import { attempts, averageTime, countsByStage, filterMap, memoryReport } from './report';

const id = 'm-trig-a9';
const start = 1_765_000_000_000;
const answer = (
  row: SrsRecord | undefined,
  kind: ReviewKind,
  day = 0,
  correct = true,
  evidence?: Evidence,
  ms: number | null = 4000,
) =>
  reviewRecord(
    row,
    id,
    correct,
    ms,
    { kind, answer: correct ? 'ok' : 'x' },
    start + day * DAY,
    evidence,
  );

test('six ranks require successful answers. Active days and hints cannot confer delayed recall', () => {
  assert.equal(stageOf(), 0);
  const miss = answer(undefined, 'choice', 0, false);
  assert.equal(stageOf(miss), 0);
  const seen = answer(miss, 'choice');
  const gap = answer(seen, 'missing');
  const aided = answer(gap, 'builder', 0, true, { hinted: true });
  const assembled = answer(aided, 'builder');
  assert.deepEqual([seen, gap, aided, assembled].map(stageOf), [1, 2, 2, 3]);
  assert.equal(checkpoint(aided.memory), undefined);
  const early = answer(assembled, 'builder', 7 - 1 / DAY);
  assert.equal(stageOf(early), 3);
  assert.deepEqual(checkpoint(early.memory), { kind: 'week', due: start + 7 * DAY });
  const week = answer(early, 'builder', 7);
  assert.equal(stageOf(week), 4);
  assert.equal(week.memory!.weekTest, true);
  assert.equal(stageOf(answer(week, 'missing', 40)), 4);
  const month = answer(week, 'builder', 30);
  assert.equal(stageOf(month), 5);
  assert.equal(month.memory!.monthTest, true);
  assert.equal(checkpoint(month.memory), undefined);
  assert.equal(week.memory!.monthlyAt, undefined);
  assert.equal(stageOf(answer(month, 'builder', 60)), 5);
});

test('late returns require a separate proof, failed and assisted checks require learning again', () => {
  const expert = answer(undefined, 'builder');
  const missed = answer(expert, 'builder', 7, false);
  assert.equal(checkpoint(missed.memory), undefined);
  assert.deepEqual(memoryReport({ [id]: missed }).week, { remembered: 0, tested: 1 });
  const learned = answer(missed, 'builder', 20);
  const late = answer(learned, 'builder', 55);
  const again = answer(late, 'builder', 55);
  assert.equal(stageOf(again), 4);
  assert.deepEqual(checkpoint(again.memory), { kind: 'month', due: start + 62 * DAY });
  const hint = answer(again, 'builder', 62, true, { hinted: true });
  const report = memoryReport({ [id]: hint });
  assert.equal(report.tests.length, 0);
  assert.equal(stageOf(hint), 4);
  assert.deepEqual(report.month, { remembered: 0, tested: 1 });
  assert.equal(stageOf(answer(again, 'builder', 62)), 5);
  assert.deepEqual(
    memoryReport({ [id]: learned }).tests.map((s) => s.card.id),
    [id],
  );
});

test('untimed, self-assessed and corrupt durations never invent an average. No rank for old intervals alone', () => {
  const old = createInitialSrsRecord(id, start);
  old.intervalDays = 50;
  old.mastery = 100;
  assert.equal(stageOf(old), 0);
  old.correctCount = 10;
  assert.equal(stageOf(old), 1);
  assert.equal(averageTime(old), undefined);
  let row = answer(old, 'recall', 0, true, {}, 3500);
  for (const ms of [null, -1, NaN, Infinity]) row = answer(row, 'lesson', 0, true, {}, ms);
  assert.equal(averageTime(row), undefined);
  row = answer(row, 'choice', 0, true, { hinted: true }, 300);
  row = answer(row, 'game', 1, false, {}, 700);
  row = answer(row, 'assemble', 2, true, {}, 2000);
  assert.equal(averageTime(row), 1000);
  assert.equal(row.memory?.fastestMs, 2000);
  assert.equal(row.memory?.bestStreak, 6);
  assert.equal(attempts(row), 18);
  assert.equal(attempts(), 0);
  assert.equal(stageOf(row), 2);
});

test('top confusions remain bounded and preserve catalogue identity without accepting arbitrary options', () => {
  const old = createInitialSrsRecord(id, start);
  old.lastMistake = { kind: 'choice', answer: 'y', at: start };
  assert.deepEqual(frequentMistakes(old), [{ answer: 'y', count: 1 }]);
  let row = {
    ...old,
    memory: remember(old, false, 1, 'choice', 'y', start, { confusedWith: 'm-trig-a8' }),
  };
  for (const alternative of ['y', ' ', undefined, 'a', 'b', 'c', 'd', 'e', 'f', 'w'.repeat(1000)]) {
    row = { ...row, memory: remember(row, false, 1, 'choice', alternative, start) };
  }
  assert.equal(row.memory.confusions.length, 6);
  assert.equal(row.memory.confusions[1].answer.length, 512);
  assert.deepEqual(row.memory.confusions[0], { answer: 'y', count: 3, formulaId: 'm-trig-a8' });
  const target = CORE_FORMULAS[0];
  const cards = CORE_FORMULAS.slice(0, 30);
  const sample = quizCard(cards, 2, 0, 'treasure', false, target);
  const prior = sample.options.find(
    (value) => value !== sample.correct && value !== target.wrongLatex,
  )!;
  const wrong = reviewRecord(
    undefined,
    target.id,
    false,
    3000,
    { kind: 'game', answer: prior },
    start,
  );
  const history = { [target.id]: wrong };
  let before = 0,
    after = 0;
  for (let seed = 1; seed <= 32; seed++) {
    const fresh = quizCard(cards, seed, 0, 'treasure', false, target);
    const personal = quizCard(cards, seed, 0, 'treasure', false, target, history);
    before += Number(fresh.options.includes(prior));
    after += Number(personal.options.includes(prior));
    assert.equal(new Set(personal.options).size, 4);
    assert.equal(personal.correct, fresh.correct);
    assert.deepEqual(
      quizCard(cards, seed, 0, 'daily', false, target, history),
      quizCard(cards, seed, 0, 'daily', false, target),
    );
  }
  assert.ok(after >= 24 && after > before);
  wrong.memory!.confusions = [
    { answer: 'free text', count: 40 },
    { answer: target.latex, count: 30 },
  ];
  assert.deepEqual(
    quizCard(cards, 1, 0, 'treasure', false, target, history),
    quizCard(cards, 1, 0, 'treasure', false, target),
  );
});

test('records compare solved count, accuracy, then elapsed time across all finishing cards', () => {
  const topicId = getStudyCard(id)!.topicId;
  const total = studyCardsByTopic(topicId).length;
  const mode = 'marathon';
  const session = { topicId, mode, correct: total, total, durationMs: 45223 };
  const slow = { ...session, durationMs: 56902 };
  const partial = { ...session, correct: total - 1 };
  assert.equal(betterResult(partial, slow), false);
  assert.equal(betterResult(session, { ...session, total: total + 1 }), true);
  let row = answer(undefined, mode, 0, true, { session: slow });
  const previous = answer(row, mode, 0, true, { session: partial });
  row = answer(previous, mode, 0, true, { session });
  for (const invalid of [
    { total: 0 },
    { correct: -1 },
    { correct: total + 1 },
    { durationMs: NaN },
    { durationMs: -1 },
    { topicId: '' },
    { mode: '' },
  ]) {
    row = answer(row, mode, 0, true, { session: { ...session, ...invalid } });
  }
  const srs = { [id]: row, 'm-trig-a8': previous };
  assert.deepEqual(topicRecords(srs), [session]);
  assert.deepEqual(topicRecords({ 'm-trig-a8': previous, [id]: row }), [session]);
  const group = memoryReport(srs).groups.find((g) => g.id === topicId)!;
  assert.equal(group.perfect, true);
  assert.ok(group.bestStreak > 0 && group.correct === group.attempts);
  assert.equal(group.explored, 2);
  assert.equal(group.fastestMs, 4000);
});

test('all catalogue entries appear once on the map. Invalid foreign data never inflates totals', () => {
  const srs = { [id]: answer(undefined, 'missing'), removed: answer(undefined, 'builder') };
  const { groups } = memoryReport(srs);
  assert.equal(groups.length, 39);
  assert.equal(new Set(groups.flatMap((g) => g.cards.map((c) => c.id))).size, STUDY_CARDS.length);
  assert.deepEqual(countsByStage(srs), [615, 0, 1, 0, 0, 0]);
  assert.deepEqual(
    filterMap(groups, srs, 'alg-trig-adv', 2, 'КОСИНУС подвійного')[0].cards.map((c) => c.id),
    [id],
  );
  assert.equal(filterMap(groups, srs, '', undefined, 'unknown').length, 0);
  assert.equal(filterMap(groups, srs, '', undefined, '').length, 39);
  assert.equal(filterMap(groups, srs, '', 0, '').flatMap((g) => g.cards).length, 615);
  assert.equal(getStudyCard('constructor'), undefined);
  assert.equal(getStudyCard(), undefined);
  assert.deepEqual(studyCardsByTopic('unknown'), []);
});
