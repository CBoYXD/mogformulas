import { strict as assert } from 'node:assert';
import test from 'node:test';
import { ALL_FORMULAS } from '../../../data/formulas';
import { createInitialSrsRecord } from '../../../engine/srs';
import { countsForUpdate, studyCounts } from './account';

test('profile counts include reviewed catalogue ids and the 80% mastery boundary', () => {
  const [a, b, c] = ALL_FORMULAS.map((card) => card.id);
  const counts = studyCounts(
    {
      [a]: { ...createInitialSrsRecord(a, 1), lastReviewedAt: 7, mastery: 80 },
      [b]: { ...createInitialSrsRecord(b, 1), lastReviewedAt: 7, mastery: 79 },
      [c]: createInitialSrsRecord(c, 1),
      removed: { ...createInitialSrsRecord('removed', 1), lastReviewedAt: 7, mastery: 100 },
    },
    10,
  );
  assert.deepEqual(counts, { studiedCount: 2, masteredCount: 1 });
});

test('a new or partial device cannot reduce the account counters while renaming or logging in', () => {
  const known = { studiedCount: 12, masteredCount: 7 };
  assert.equal(countsForUpdate({ studiedCount: 0, masteredCount: 0 }), undefined);
  assert.equal(countsForUpdate({ ...known, studiedCount: 11 }, known), undefined);
  assert.equal(countsForUpdate({ ...known, masteredCount: 6 }, known), undefined);
  assert.deepEqual(countsForUpdate(known), known);
  const updated = { studiedCount: 14, masteredCount: 8 };
  assert.deepEqual(countsForUpdate(updated, known), updated);
});
