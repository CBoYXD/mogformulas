import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeLesson,
  type CourseProgress,
  type Position,
} from '../../../engine/progress/lessons';
import { courseSummary, matchingCourses } from './catalog';

const empty: CourseProgress = { reviews: {} };
const place: Position = { topicId: 'alg-integ', lessonId: 'linear-int', section: 'check' };
const now = Date.UTC(2026, 5, 7);
const day = 86_400_000;

test('course search opens a lesson or focuses its specific reference and respects subject filters', () => {
  const lessons = matchingCourses(empty, 'math', '   КІЛЬКА ФУНКЦІЙ ПІД ');
  assert.deepEqual(
    lessons.map((m) => m.position),
    [{ ...place, section: 'explain' }],
  );
  const cards = matchingCourses(empty, 'all', 'cos 2\\alpha');
  assert.deepEqual(
    cards.map((m) => m.position),
    [
      {
        topicId: 'alg-trig-adv',
        lessonId: 'double-cos',
        section: 'formulas',
        formulaId: 'm-trig-a8',
      },
    ],
  );
  assert.deepEqual(matchingCourses(empty, 'physics', 'cos 2\\alpha'), []);
  assert.deepEqual(matchingCourses(empty, 'math', 'немає такого уроку 123'), []);
});

test('finishing a check advances the bookmark and prioritizes the oldest due lesson', () => {
  const passed = completeLesson(empty, place, true, now);
  const both = completeLesson(
    passed,
    { topicId: 'alg-trig-adv', lessonId: 'half', section: 'check' },
    false,
    now + 30,
  );
  assert.deepEqual(empty, { reviews: {} });
  assert.equal(courseSummary(empty, now).total > 39, true);
  const progress = courseSummary(passed, now);
  assert.equal(progress.completed, 1);
  assert.deepEqual(progress.resume, { ...place, lessonId: 'method', section: 'explain' });
  assert.equal(progress.due.length, 0);
  assert.equal(courseSummary(both, now + day / 4 + 29).reviewing, undefined);
  assert.equal(courseSummary(both, now + day / 4 + 30).reviewing?.lesson.id, 'half');
  assert.deepEqual(
    courseSummary(both, now + day).due.map((item) => item.lesson.id),
    ['half', 'linear-int'],
  );
  assert.deepEqual(
    matchingCourses(both, 'started', '')
      .map((m) => m.course.id)
      .sort(),
    ['alg-integ', 'alg-trig-adv'],
  );
});

test('a saved example stays selected and the started filter includes an unfinished course', () => {
  const progress = { ...empty, last: { ...place, section: 'example' as const } };
  assert.deepEqual(courseSummary(progress, now).resume, progress.last);
  assert.deepEqual(
    matchingCourses(progress, 'started', '').map((m) => m.course.id),
    ['alg-integ'],
  );
  assert.deepEqual(
    courseSummary({ ...empty, last: { ...place, lessonId: 'absent' } }, now).resumeLesson,
    undefined,
  );
});

test('the class filter covers both endpoints and the middle of multi-grade courses', () => {
  const ids = (grade: number) =>
    matchingCourses(empty, 'physics', '', grade).map((item) => item.course.id);
  assert.ok([7, 8, 9, 10].every((grade) => ids(grade).includes('phy-kin')));
  assert.ok(!ids(11).includes('phy-kin'));
  assert.ok(!ids(9).includes('phy-mkt'));
  assert.ok(ids(10).includes('phy-mkt'));
  assert.ok(!ids(11).includes('phy-mkt'));
  assert.ok(!ids(10).includes('alg-trig-adv'));
  assert.deepEqual(matchingCourses(empty, 'started', '', 10), []);
  assert.deepEqual(matchingCourses(empty, 'math', 'cos 2α', 9), []);
  assert.deepEqual(
    matchingCourses(empty, 'math', 'cos 2α', 10),
    matchingCourses(empty, 'math', 'cos 2\\alpha'),
  );
});
