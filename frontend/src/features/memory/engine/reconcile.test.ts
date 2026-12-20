import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSrsRecord } from '../../../engine/srs';
import { mergeReviews } from './reconcile';

const first = { ...createInitialSrsRecord('m-trig-a8', 1), lastReviewedAt: 10, correctCount: 1 };
const other = { ...createInitialSrsRecord('m-trig-a9', 1), lastReviewedAt: 12, wrongCount: 1 };

test('reconcile caches by card, retaining local progress for untouched and newer rows', () => {
  const local = Object.freeze({ [first.formulaId]: first });
  const backup = {
    [first.formulaId]: { ...first, lastReviewedAt: 9 },
    [other.formulaId]: other,
  };
  const saved = mergeReviews(local, backup);
  assert.deepEqual(saved, { ...local, [other.formulaId]: other });
  assert.equal(mergeReviews(saved, backup), saved);
  assert.equal(mergeReviews(saved, null), saved);
  assert.deepEqual(mergeReviews(backup, saved), saved);
});

test('equal clock ticks retain both attempts and a damaged backup cannot erase a good row', () => {
  const local = { [first.formulaId]: first };
  const updated = { ...first, wrongCount: 1 };
  const more = { [first.formulaId]: updated };
  assert.deepEqual(mergeReviews(local, more), more);
  assert.equal(mergeReviews(more, local), more);
  assert.equal(mergeReviews(more, { [first.formulaId]: { ...first, lastReviewedAt: NaN } }), more);
});
