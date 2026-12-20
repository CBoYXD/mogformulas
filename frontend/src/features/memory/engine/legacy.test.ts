import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewRecord, reviewQueues } from '../../../engine/progress/review';
import { STUDY_CARDS, STUDY_CARD_MAP } from '../../../data/curatedCatalog';

test('older per-profile records keep intervals, diagnosis, first mistakes and participating totals', () => {
  const id = 'm-trig-a8';
  const now = 1_778_879_400_000;
  const legacy = {
    formulaId: id,
    correctCount: 2,
    wrongCount: 1,
    lastReviewedAt: now - 90000,
    nextReviewAt: now - 1,
    ease: 2.5,
    intervalDays: 1,
    repetitions: 1,
    mastery: 48,
  };
  const copy = structuredClone(legacy);
  const hit = reviewRecord(legacy, id, true, null, { kind: 'choice' }, now);
  assert.deepEqual(legacy, copy);
  assert.equal(hit.nextReviewAt, now + 4 * 86400000);
  assert.deepEqual([hit.correctCount, hit.wrongCount, hit.repetitions], [3, 1, 2]);
  const missed = reviewRecord(
    hit,
    id,
    false,
    4200,
    { kind: 'assemble', answer: 'x', expected: 'y' },
    now + 1,
  );
  assert.deepEqual(missed.skills?.recognize, { correct: 1, total: 1 });
  assert.equal(missed.lastMistake?.answer, 'x');
  assert.equal(missed.nextReviewAt, now + 1 + 6 * 3600000);
  const queues = reviewQueues(STUDY_CARDS, { [id]: missed }, now + 1);
  assert.deepEqual(queues.active, [STUDY_CARD_MAP[id]]);
  assert.equal(queues.due.length, 0);
  assert.equal(STUDY_CARDS.length, 616);
});
