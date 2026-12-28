import { notationMatcher } from '../../../engine/notationSearch';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_FORMULAS } from '../../../data/curatedCatalog';
import {
  searchFormulas,
  topicCards,
  topicBranches,
  topicConcepts,
  selectedCount,
  selectedPreset,
} from './catalog';

test('curriculum search combines subject and numeric grade with Ukrainian case folding and symbol descriptions', () => {
  assert.deepEqual(
    searchFormulas(CORE_FORMULAS, '  КОСИНУС Подвійного кута ', 'math', 10).map((f) => f.id),
    ['m-trig-a8', 'm-trig-a9', 'm-trig-a29'],
  );
  assert.deepEqual(
    searchFormulas(CORE_FORMULAS, 'Фокусна відстань', 'physics', 9).map((f) => f.id),
    ['p-opt-2'],
  );
  assert.deepEqual(searchFormulas(CORE_FORMULAS, 'Фокусна відстань', 'physics', 10), []);
  assert.deepEqual(searchFormulas(CORE_FORMULAS, 'Фокусна відстань', 'math', 'all'), []);
  assert.deepEqual(
    searchFormulas(CORE_FORMULAS, 'Швидкість', 'math', 11).map((f) => f.id),
    ['m-der-7'],
  );
});

test('every selectable grade branch opens a nonempty matching deck and only the right concept notes', () => {
  const all = topicBranches('all', 'all').flatMap((branch) => branch.topics);
  const ids = new Set(all.map((topic) => topic.id));
  assert.equal(ids.size, all.length);
  assert.equal(selectedCount(ids), CORE_FORMULAS.length);
  assert.equal(selectedPreset(ids), 0);
  for (const subject of ['math', 'physics'] as const) {
    for (let grade = 7; grade <= 11; grade++) {
      const matching = CORE_FORMULAS.filter(
        (card) => card.subject === subject && card.grade === grade,
      );
      const topics = topicBranches(subject, grade).flatMap((branch) => branch.topics);
      assert.deepEqual(
        new Set(topics.map((topic) => topic.id)),
        new Set(matching.map((card) => card.topicId)),
      );
      for (const topic of topics) {
        const expected = matching.filter((card) => card.topicId === topic.id);
        assert.deepEqual(
          topicCards(topic.id, grade).map((card) => card.id),
          expected.map((card) => card.id),
        );
        assert.ok(topicConcepts(topic.id, grade).every((item) => item.grades.includes(grade)));
      }
    }
  }
  assert.ok(topicConcepts('phy-kin', 'all').some((item) => item.id === 'motion-graphs'));
  assert.ok(topicConcepts('phy-kin', 7).some((item) => item.id === 'motion-graphs'));
  assert.ok(!topicConcepts('phy-kin', 8).some((item) => item.id === 'motion-graphs'));
  assert.deepEqual(topicCards('removed-course'), []);
});

test('printed symbols and compact math find the same formulas as LaTeX', () => {
  const ids = (query: string) =>
    searchFormulas(CORE_FORMULAS, query, 'all', 'all').map((card) => card.id);
  assert.ok(ids('cos 2α').includes('m-trig-a8'));
  assert.deepEqual(ids('cos 2α'), ids('\\cos 2\\alpha'));
  assert.ok(ids('cos²α − sin²α').includes('m-trig-a8'));
  assert.ok(ids('I = U/R').length > 0);
  assert.equal(notationMatcher('\\')('\\alpha'), false);
});
