import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseMap, resolvePosition } from '../../data/courses/curriculum';
import { completion, lessonKey } from '../../engine/progress/lessons';
import { lessonHash, parseRoute } from '../../navigation';
import published from './fixtures/published.json';

// Historical URLs and storage keys are input, independent of today's catalogue and route builder.
// Leave this fixture intact when adding a lesson. Migrations should recognize the old links too.
test('published lesson steps reopen with the same bookmark and saved completion', () => {
  for (const [topicId, lessons] of Object.entries(published)) {
    for (const lessonId of Object.keys(lessons)) {
      const key = topicId + '/' + lessonId;
      const reviews = { [key]: { completed: 100, due: 200, passes: 1 } };
      assert.equal(lessonKey(topicId, lessonId), key);
      for (const section of ['explain', 'example', 'check', 'formulas'] as const) {
        const href = '#courses/' + topicId + '/lesson/' + lessonId + '/' + section;
        const route = parseRoute(href);
        assert.deepEqual(route.position, { topicId, lessonId, section }, href);
        assert.equal(lessonHash(route.position), href);
        const place = resolvePosition(route.position);
        assert.ok(place, href);
        assert.equal(place.lesson.id, lessonId);
        assert.equal(completion(place.course, { reviews }), 1, key);
      }
    }
  }
});

test('published formula links keep their course, lesson and focused card', () => {
  for (const [topicId, lessons] of Object.entries(published)) {
    const course = courseMap.get(topicId);
    assert.ok(course, topicId);
    const available = new Set(course.formulas.map((card) => card.id));
    for (const [lessonId, cards] of Object.entries(lessons)) {
      for (const formulaId of cards) {
        const href = '#courses/' + topicId + '/lesson/' + lessonId + '/formulas/' + formulaId;
        const route = parseRoute(href);
        assert.ok(available.has(formulaId), href);
        assert.deepEqual(
          route.position,
          { topicId, lessonId, section: 'formulas', formulaId },
          href,
        );
        assert.equal(lessonHash(route.position), href);
        assert.equal(resolvePosition(route.position)?.lesson.id, lessonId, href);
        assert.deepEqual(parseRoute('#courses/' + topicId + '/' + formulaId), {
          tab: 'courses',
          topicId,
          formulaId,
        });
      }
    }
  }
});
