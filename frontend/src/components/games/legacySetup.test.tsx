import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { GamesView } from './GamesView';

const noop = () => {};
const actions = {
  onClassic: noop,
  onDuels: noop,
  onRecord: noop,
  onTreasureDuel: noop,
  onRanked: noop,
};

test('legacy setup uses the checked topics without expanding them to the full study catalogue', () => {
  for (const mode of ['blitz', 'survival', 'treasure'] as const) {
    const html = renderToStaticMarkup(
      <GamesView {...actions} topicIds={['alg-trig-adv', 'phy-dyn']} initialMode={mode} />,
    );
    assert.match(html, /Формул у наборі — 48/);
    assert.match(html, /value="alg-trig-adv"/);
    assert.match(html, /value="phy-dyn"/);
    assert.doesNotMatch(html, /value="alg-integ"/);
    assert.equal(html.includes('Зіграти вдвох'), mode === 'treasure');
    assert.equal(html.includes('Рейтингова хвилина'), mode === 'blitz');
  }
});

test('legacy lobbies fall back to the 480 core cards and independent activities keep their controls', () => {
  const render = (mode: 'blitz' | 'lab' | 'reactor' | 'daily') =>
    renderToStaticMarkup(
      <GamesView {...actions} topicIds={['deleted-topic']} initialMode={mode} />,
    );
  assert.match(render('blitz'), /Формул у наборі — 480/);
  assert.match(render('lab'), /До дослідів/);
  assert.match(render('reactor'), /Закон Ома/);
  assert.match(render('daily'), /Виклик дня/);
  for (const mode of ['lab', 'reactor', 'daily'] as const)
    assert.doesNotMatch(render(mode), /Усі теми набору/);
});
