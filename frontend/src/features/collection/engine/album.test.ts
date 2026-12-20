import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'katex';
import { getStudyCard, studyCardsByTopic } from '../../../data/curatedCatalog';
import { empty, reward } from '../../../engine/games/rewards';
import { reviewRecord, type ReviewKind } from '../../../engine/progress/review';
import { hasLaurel } from '../../memory/engine/report';
import { DAY } from '../../memory/engine/mastery';
import { decodeAppearance, defaults, pinAward } from '../../profile/engine/appearance';
import type { SrsMap } from '../../../types/curriculum';
import { album, cardList, showcase } from './album';

const now = 1_788_999_123_456;
function play(
  srs: SrsMap,
  id: string,
  kind: ReviewKind = 'builder',
  correct = true,
  day = 0,
  hinted = false,
) {
  srs[id] = reviewRecord(srs[id], id, correct, 8700, { kind }, now + day * DAY, { hinted });
}

test('earned editions use stable catalogue serials, hints do not open a card', () => {
  const srs: SrsMap = {};
  const initial = album(srs, empty());
  assert.equal(initial.earned.size, 0);
  assert.equal(initial.cards.length, 616);
  const id = 'm-trig-a8';
  play(srs, id, 'builder', true, 0, true);
  assert.equal(album(srs, empty()).opened.length, 0);
  play(srs, id);
  const next = album(srs, empty());
  assert.equal(next.opened.length, 1);
  assert.equal(next.opened[0].serial, initial.cards.find((c) => c.formula.id === id)!.serial);
  assert.equal(cardList(next.cards, 'math', 'alg-trig-adv', true).length, 1);
  assert.equal(cardList(next.cards, 'physics', '', true).length, 0);
  assert.equal(cardList(next.cards, '', '', false)[0].rank, 3);
});

test('each artifact counts distinct formulas, validates its mathematical rendering and never pays gold', () => {
  const srs: SrsMap = {};
  const games = empty();
  for (const [topic, n, kind] of [
    ['geo-tri', 3, 'choice'],
    ['alg-trig-adv', 3, 'builder'],
    ['phy-dc', 5, 'builder'],
  ] as const) {
    for (const card of studyCardsByTopic(topic).slice(0, n)) play(srs, card.id, kind);
  }
  const all = album(srs, games);
  assert.equal(all.artifacts.length, 4);
  for (const item of all.artifacts) {
    assert.equal(item.open, true, item.name);
    assert.equal(item.progress, item.target);
    assert.ok(renderToString(item.equation, { throwOnError: true }).includes('katex'));
  }
  assert.ok(all.earned.has('secret:bridge'));
  assert.deepEqual(games, empty());
});

test('secret achievements, full marathon and wallet medals can be displayed without affecting scores', () => {
  const srs: SrsMap = {};
  const id = 'm-trig-a8';
  play(srs, id, 'choice', false);
  for (const day of [1, 2, 3, 8, 31]) play(srs, id, 'builder', true, day);
  const initial = album(srs, empty());
  assert.deepEqual(
    initial.surprises.map((s) => s.open),
    [false, true, true, true],
  );
  const topicId = getStudyCard(id)!.topicId;
  const total = studyCardsByTopic(topicId).length;
  for (const correct of [total - 1, total]) {
    srs[id] = reviewRecord(srs[id], id, true, 4000, { kind: 'marathon' }, now + 32 * DAY, {
      session: { mode: 'marathon', topicId, total, correct, durationMs: 60000 },
    });
    assert.equal(hasLaurel(srs), correct === total);
  }
  const wallet = reward({ ...empty(), gold: 100 }, { type: 'badge', badge: 'circle' });
  const next = album(srs, wallet);
  assert.equal(next.honors.length, 1);
  const favorites = ['secret:again', 'badge:circle', 'topic:' + topicId];
  assert.deepEqual(
    showcase(next.earned, [...favorites, 'artifact:light', 'other']).map((item) => item.id),
    favorites,
  );
  assert.deepEqual(pinAward(favorites, 'card:' + id), favorites);
  assert.deepEqual(pinAward(favorites, favorites[1]), [favorites[0], favorites[2]]);
  assert.deepEqual(pinAward([], favorites[1]), [favorites[1]]);
});

test('appearance accepts only known options and at most three distinct favorites', () => {
  assert.deepEqual(decodeAppearance(7), defaults());
  assert.deepEqual(
    decodeAppearance({ frame: 'constructor', accent: 42, avatar: 'toString', sound: null }),
    defaults(),
  );
  assert.deepEqual(
    decodeAppearance({
      showcase: [
        'badge:circle',
        'badge:circle',
        null,
        '!',
        'topic:alg',
        'card:m-tri-2',
        'secret:moon',
      ],
      animated: false,
      sound: 'glass',
    }),
    {
      ...defaults(),
      sound: 'glass',
      animated: false,
      showcase: ['badge:circle', 'topic:alg', 'card:m-tri-2'],
    },
  );
});
