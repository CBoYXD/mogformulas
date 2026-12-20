import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { type LootDrop, type LootKind } from '../../engine/games/loot';
import { Catch, LootLegend } from './Catch';

function item(kind: LootKind, lane: number, startMs = 0): LootDrop {
  return { id: kind, kind, lane, startMs, durationMs: 1600 };
}

test('lobby explains all six items with distinct graphics and scoring', () => {
  const html = renderToStaticMarkup(<LootLegend />);
  assert.equal(html.match(/<svg /g)?.length, 6);
  const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), (m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [title, points] of [
    ['Монета', '+10'],
    ['Алмаз', '+50'],
    ['Корона', '+150'],
    ['Блискавка', '×2 · 3 с'],
    ['Камінь', '−30'],
    ['Бомба', '−100'],
  ]) {
    const row = html.split('</li>').find((section) => section.includes(title));
    assert.ok(row?.includes(points));
  }
});

test('joining a running wave restores the timer, active boost and four keyboard targets', () => {
  const now = Date.now();
  const html = renderToStaticMarkup(
    <Catch
      drops={[item('coin', 0), item('gem', 1), item('crown', 2), item('bomb', 3)]}
      taken={[]}
      startedAt={now - 450}
      end={now + 9_550}
      boostUntil={now + 2_000}
      score={500}
      onCollect={() => assert.fail('rendering must not collect anything')}
    />,
  );
  assert.match(html, /role="timer"/);
  assert.match(html, /Подвійні бали/);
  assert.equal(html.match(/<button /g)?.length, 4);
  for (const [lane, label] of [
    'Монета, +20',
    'Алмаз, +100',
    'Корона, +300',
    'Бомба, −100',
  ].entries()) {
    assert.ok(html.includes(label + ', клавіша ' + (lane + 1)));
    assert.ok(html.includes('aria-keyshortcuts="' + (lane + 1) + '"'));
  }
});

test('only active, unclaimed objects are buttons and a shorter match takes precedence', () => {
  const now = Date.now();
  const wave = (end: number) =>
    renderToStaticMarkup(
      <Catch
        drops={[
          item('coin', 0),
          item('bolt', 1, 5200),
          item('rock', 2, 4800),
          item('gem', 3, 9000),
        ]}
        taken={['bolt']}
        startedAt={now - 5500}
        end={end}
        boostUntil={now - 1}
        score={0}
        onCollect={() => assert.fail('rendering must not collect anything')}
      />,
    );
  const html = wave(now + 2000);
  assert.equal(html.match(/<button /g)?.length, 1);
  assert.match(html, /Камінь, −30, клавіша 3/);
  assert.doesNotMatch(html, /Подвійні бали/);
  assert.doesNotMatch(wave(now), /<button /);
});
