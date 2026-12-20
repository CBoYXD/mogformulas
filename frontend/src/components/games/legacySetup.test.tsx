import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { GamesView } from './GamesView';

const noop = () => {};

test('GamesView opens solo modes without Treasure', () => {
  const html = renderToStaticMarkup(
    <GamesView
      topicIds={[]}
      onClassic={noop}
      onDuels={noop}
      onRecord={noop}
    />,
  );
  assert.match(html, /Бліц/);
  assert.match(html, /Виживання/);
  assert.match(html, /Лабораторія/);
  assert.match(html, /Реактор/);
  assert.doesNotMatch(html, /Скарбничка|data-mode="treasure"/);
});
