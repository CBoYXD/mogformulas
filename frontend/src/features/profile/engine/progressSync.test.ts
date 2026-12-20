import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergeBotHistory,
  mergeCourseProgress,
  mergeGameProgress,
} from './progressSync';

test('mergeGameProgress keeps highest personal bests and best same-day daily', () => {
  const merged = mergeGameProgress(
    {
      blitz: 14,
      survival: 3,
      reactor: 0,
      lab: 2,
      daily: { date: '2026-12-20', marks: [true, false, true], correct: 2 },
    },
    {
      blitz: 9,
      survival: 8,
      reactor: 4,
      lab: 1,
      daily: { date: '2026-12-20', marks: [true, true, true], correct: 3 },
    },
  );
  assert.deepEqual(merged, {
    blitz: 14,
    survival: 8,
    reactor: 4,
    lab: 2,
    daily: { date: '2026-12-20', marks: [true, true, true], correct: 3 },
  });
});

test('mergeCourseProgress keeps newest completion per lesson', () => {
  const merged = mergeCourseProgress(
    {
      reviews: {
        'alg/a': { completed: 200, passes: 2, due: 500 },
        'alg/b': { completed: 50, passes: 1, due: 100 },
      },
      last: { topicId: 'alg', lessonId: 'a', section: 'check' },
    },
    {
      reviews: {
        'alg/a': { completed: 100, passes: 1, due: 300 },
        'alg/c': { completed: 300, passes: 1, due: 600 },
      },
    },
  );
  assert.equal(merged.reviews['alg/a'].completed, 200);
  assert.equal(merged.reviews['alg/b'].completed, 50);
  assert.equal(merged.reviews['alg/c'].completed, 300);
  assert.equal(merged.last?.lessonId, 'a');
});

test('mergeBotHistory deduplicates by id and sorts newest first', () => {
  const make = (id: string, playedAt: string) => ({
    id,
    playedAt,
  });
  const merged = mergeBotHistory(
    [make('b1', '2026-12-20T10:00:00Z'), make('b2', '2026-12-20T12:00:00Z')],
    [make('b1', '2026-12-20T10:00:00Z'), make('b3', '2026-12-20T11:00:00Z')],
  );
  assert.deepEqual(
    merged.map((m) => m.id),
    ['b2', 'b3', 'b1'],
  );
});
