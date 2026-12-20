import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { CurriculumView } from '../../../components/CurriculumView';
import { CORE_FORMULAS, CORE_TOPIC_IDS } from '../../../data/curatedCatalog';

test('render: library count, all-topics preset and classic button follow the topic selection', () => {
  function library(ids: string[]) {
    const noop = () => {};
    return renderToStaticMarkup(
      <CurriculumView
        selectedTopicIds={ids}
        onChangeSelectedTopics={noop}
        onStartWithTopics={noop}
        onCourse={noop}
        srs={{}}
        onFlashcardReview={noop}
      />,
    );
  }
  for (const ids of [[], CORE_TOPIC_IDS, ['alg-integ'], ['alg-trig-adv', 'alg-trig-base']]) {
    const page = library(ids);
    const expected = CORE_FORMULAS.filter((f) => !ids.length || ids.includes(f.topicId)).length;
    assert.match(page, new RegExp('Класика · <span[^>]*>' + expected + '</span>'));
    assert.match(page, /data-testid="start-practice-btn"/);
    if (!ids.length || ids.length === CORE_TOPIC_IDS.length)
      assert.match(page, /<option[^>]*selected[^>]*>Повний курс/);
    if (ids.length === 2) assert.match(page, /<option[^>]*selected[^>]*>Уся тригонометрія/);
    if (ids.length === 1) assert.match(page, /<option[^>]*selected[^>]*>Власний набір/);
  }
});
