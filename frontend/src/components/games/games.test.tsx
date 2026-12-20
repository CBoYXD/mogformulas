import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import {
  CORE_FORMULAS,
  CORE_FORMULA_MAP,
  CORE_TOPICS,
  getCoreFormulasByTopics,
} from '../../data/curatedCatalog';
import { answerKey } from '../../engine/formulaContract';
import { MODE_DIFFICULTIES } from '../../types/curriculum';
import {
  answerExplanation,
  dailyDeck,
  dayKey,
  drawCard,
  levelPool,
  points,
  quizCard,
  shareDaily,
  survivalMs,
} from '../../engine/games/engine';
import { CATCH_MS, createDrops } from '../../engine/games/loot';
import {
  LABS,
  experiment,
  flight,
  format,
  isTarget,
  period,
  refraction,
  type Experiment,
} from '../../engine/games/experiments';
import { GamesView } from './GamesView';
import { loadGameProgress } from '../../services/gameProgress';
import { BADGES, CHESTS, DAILY_LENGTH, reward } from '../../engine/games/rewards';
import { MODULE_COUNT, reactorTask, reactorTemp } from '../../engine/games/reactorTasks';

const noop = () => {};
const props = { topicIds: [], onClassic: noop, onRecord: noop, onDuels: noop };

test('training hub is standalone, keeps classic separate, and displays seeded daily challenge', () => {
  const html = renderToStaticMarkup(<GamesView {...props} />);
  for (const mode of ['classic', 'blitz', 'survival', 'lab', 'reactor', 'treasure']) {
    assert.ok(html.includes('data-mode="' + mode + '"'));
  }
  assert.ok(html.includes('Виклик дня'));
  assert.ok(html.includes('Без таймера'));
  const setup = renderToStaticMarkup(
    <GamesView {...props} initialMode="blitz" onRanked={noop} topicIds={['alg-integ']} />,
  );
  assert.ok(setup.includes('Рейтингова хвилина'));
  assert.ok(setup.includes('Обрані в довіднику'));
  assert.ok(!setup.includes('Маятник'));
  const vault = renderToStaticMarkup(<GamesView {...props} initialMode="treasure" />);
  for (const item of [...Object.values(CHESTS), ...Object.values(BADGES)])
    assert.ok(vault.includes(item.title));
  assert.ok(!vault.includes('katex-error'));
});

test('all catalog games offer four distinct options and one accepted response, including advanced cards', () => {
  const ids = new Set<string>();
  for (const mode of ['blitz', 'treasure'] as const) {
    for (let index = 0; index < CORE_FORMULAS.length; index++) {
      const card = quizCard(CORE_FORMULAS, 157, index, mode);
      ids.add(card.formula.id);
      const opts = card.options.map(answerKey);
      assert.equal(new Set(opts).size, 4, card.formula.id);
      assert.equal(
        opts.filter((text) => text === answerKey(card.correct)).length,
        1,
        card.formula.id,
      );
      if (mode === 'blitz') {
        const aliasKeys = (card.formula.rhsAliases ?? []).map(answerKey);
        for (const key of opts.filter((item) => item !== answerKey(card.correct)))
          assert.ok(!aliasKeys.includes(key));
      }
      for (const latex of [card.premise, card.conditions, card.correct]) {
        if (latex) katex.renderToString(latex, { throwOnError: true, strict: false });
      }
    }
  }
  assert.equal(ids.size, CORE_FORMULAS.length);
  for (const id of ['m-trig-a27', 'm-trig-a28', 'm-trig-a29', 'm-int-18', 'm-int-19', 'm-int-20']) {
    assert.ok(ids.has(id), id);
  }
});

test('mistakes explain the chosen answer and reserve error hints for their own statements', () => {
  const target = CORE_FORMULA_MAP['p-kin-10'];
  const other = CORE_FORMULA_MAP['m-trig-a8'];
  const full = quizCard([target], 1, 0, 'treasure');
  const fragment = quizCard([target], 1, 0, 'blitz');
  const unrelated = answerExplanation(full, other.latex);
  assert.ok(unrelated.includes(other.title));
  assert.ok(unrelated.includes(target.intuition));
  assert.ok(!unrelated.includes(target.errorHint));
  assert.ok(answerExplanation(full, target.wrongLatex).includes(target.errorHint));
  assert.ok(!answerExplanation(fragment, other.rhsTokens.join(' ')).includes(target.errorHint));
  assert.equal(answerExplanation(fragment), target.intuition);
  assert.equal(answerExplanation(full, full.correct), target.intuition);
});

test('difficulty and survival cannot escape a narrow topic, including late floors', () => {
  for (const topic of CORE_TOPICS) {
    const cards = getCoreFormulasByTopics([topic.id]);
    for (const level of MODE_DIFFICULTIES) {
      const pool = levelPool(cards, level);
      assert.ok(pool.length);
      for (const n of [0, 9, 10, 19, 75, 1000]) {
        const answer = drawCard(pool, 42, n, 'survival');
        assert.equal(answer.topicId, topic.id);
      }
    }
  }
  for (let stage = 0; stage < 20; stage++) {
    const chosen = Array.from({ length: 10 }, (_, i) =>
      drawCard(CORE_FORMULAS, 11, stage * 10 + i, 'survival'),
    );
    assert.equal(new Set(chosen.map((x) => x.id)).size, 10);
    assert.equal(chosen[9].difficulty, Math.max(...chosen.map((q) => q.difficulty)));
  }
  const q = quizCard(CORE_FORMULAS, 42, 15, 'survival', true);
  assert.equal(q.options.length, 2);
  assert.ok(q.options.includes(q.correct));
});

test('daily decks use Kyiv calendar dates, equal subjects, and the first complete result only', () => {
  assert.equal(dayKey(new Date('2026-01-09T21:59:59Z')), '2026-01-09');
  assert.equal(dayKey(new Date('2026-01-09T22:00:00Z')), '2026-01-10');
  const date = '2026-01-10';
  const today = dailyDeck(date);
  assert.deepEqual(today, dailyDeck(date));
  assert.notDeepEqual(today, dailyDeck('2026-01-11'));
  assert.equal(today.filter((f) => f.subject === 'physics').length, 5);
  assert.equal(new Set(today.map((f) => f.id)).size, 10);
  for (let i = 0; i < today.length; i++)
    assert.equal(quizCard(today, 20260110, i, 'daily').formula.id, today[i].id);
  const marks = Array.from({ length: DAILY_LENGTH }, (_, i) => i < 4);
  const first = reward(loadGameProgress('test-daily'), { type: 'daily', date, marks });
  assert.equal(first.daily?.correct, 4);
  const second = reward(first, { type: 'daily', date, marks: marks.map(() => true) });
  assert.equal(second.daily?.correct, 4);
  const unfinished = reward(second, { type: 'daily', date: '2026-01-11', marks: [false] });
  assert.equal(unfinished, first);
  const tomorrow = reward(second, {
    type: 'daily',
    date: '2026-01-11',
    marks: marks.map(() => true),
  });
  assert.equal(tomorrow.daily?.correct, 10);
  assert.match(shareDaily(first.daily!), /4\/10/);
});

test('score rules cap blitz, preserve records, ramp survival pressure and reserve treasure points for catching', () => {
  assert.deepEqual(
    [0, 1, 2, 5, 12, 500].map((streak) => points('blitz', streak, 0)),
    [0, 100, 125, 200, 300, 300],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 8].map((streak) => points('treasure', streak, 0)),
    [0, 0, 0, 0, 0, 0, 0],
  );
  assert.equal(points('survival', 2, 8), 100);
  assert.equal(points('survival', 2, 9), 300);
  assert.equal(points('survival', 2, 10, true), 200);
  assert.equal(survivalMs('medium', 5), 28_000);
  assert.equal(survivalMs('hard', 500), 8_000);
  const best = reward(loadGameProgress('test-scores'), {
    type: 'record',
    game: 'blitz',
    score: 125,
  });
  assert.equal(reward(best, { type: 'record', game: 'blitz', score: 100 }).blitz, 125);
});

test('cosmetics cost coins only on first purchase and can never drive balance negative', () => {
  const start = loadGameProgress('test-chest');
  assert.equal(reward(start, { type: 'skin', skin: 'emerald' }), start);
  assert.equal(reward(start, { type: 'badge', badge: 'sum' }), start);
  const enough = reward(start, { type: 'gold', amount: 70 });
  const equipped = reward(enough, { type: 'skin', skin: 'emerald' });
  assert.equal(equipped.gold, 20);
  assert.equal(equipped.skin, 'emerald');
  const marked = reward(equipped, { type: 'badge', badge: 'triangle' });
  assert.equal(marked.gold, 0);
  assert.equal(marked.badge, 'triangle');
  const off = reward(marked, { type: 'badge', badge: 'triangle' });
  assert.equal(off.badge, undefined);
  const classic = reward(off, { type: 'skin', skin: 'midnight' });
  const back = reward(classic, { type: 'skin', skin: 'emerald' });
  assert.equal(back.skin, 'emerald');
  assert.equal(back.gold, 0);
  assert.equal(reward(back, { type: 'gold', amount: -10 }).gold, 0);
  for (const item of Object.values(BADGES)) assert.ok(CORE_FORMULA_MAP[item.formula]);
  for (const d of createDrops(4523)) {
    assert.ok(d.startMs < CATCH_MS && d.lane >= 0 && d.lane <= 3);
    assert.ok(d.startMs + d.durationMs <= CATCH_MS && d.durationMs > 1000);
  }
});

test('all reactor modules are solvable using integer controls and stated units', () => {
  for (const level of MODE_DIFFICULTIES)
    for (let seed = 1; seed < 100; seed++) {
      const modules = Array.from({ length: MODULE_COUNT }, (_, i) =>
        reactorTask(seed, level, i, i * 3),
      );
      for (const t of modules) {
        assert.ok(CORE_FORMULA_MAP[t.formulaId]);
        assert.ok(Number.isInteger(t.answer) && t.answer >= 0 && t.answer <= t.max);
      }
      const values = modules.map((t) => t.question.match(/\d+/g)!.map(Number));
      const [[u, r], [a, b], [v, i], [current, time], [parallel], [volts, amps, t]] = values;
      assert.deepEqual(
        modules.map((q) => q.answer),
        [u / r, a + b, v * i, current * time, parallel / 2, volts * amps * t],
      );
    }
  assert.equal(reactorTemp(20, true, 'hard'), 20);
  assert.equal(reactorTemp(60, false, 'medium'), 100);
  assert.equal(reactorTemp(95, false, 'easy'), 100);
});

test('the lab accepts equivalent angles, rounds measurements and generates reachable targets', () => {
  for (const which of Object.keys(LABS) as Experiment[])
    for (let n = 0; n < 70; n++) {
      const spec = experiment(which, 100, n);
      assert.ok(CORE_FORMULA_MAP[spec.formulaId]);
      assert.ok(isTarget(spec, spec.target));
      assert.ok(!isTarget(spec, spec.limits[1] + 1));
      if (which === 'range' || which === 'pendulum') assert.ok(spec.prompt.includes('9,8'));
      if (which === 'optics') assert.ok(spec.prompt.includes(format(spec.parameter)));
      if (which === 'range') assert.ok(isTarget(spec, 90 - spec.target));
      if (which === 'double') assert.ok(isTarget(spec, 180 - spec.target));
    }
  assert.equal(format(-1e-12, 3), format(0, 3));
  const path = flight(14, 45);
  assert.ok(Math.abs(path.range - 20) < 1e-10);
  assert.ok(Math.abs(path.point(path.duration / 2)[1] - path.height) < 1e-10);
  assert.ok(Math.abs(path.point(path.duration)[1]) < 1e-10);
  assert.ok(Math.abs(period(100) / period(25) - 2) < 1e-10);
  assert.ok(Math.abs(refraction(1, 45) - 45) < 1e-10);
});

test('the half-angle instrument takes the sign from the correct half of the unit circle', () => {
  const spec = experiment('half', 572, 1);
  assert.equal(spec.formulaId, 'm-trig-a28');
  katex.renderToString(spec.formula, { throwOnError: true });
  for (let alpha = 0; alpha <= 360; alpha++) {
    const measured = spec.reading(alpha);
    const square = (1 + Math.cos((alpha * Math.PI) / 180)) / 2;
    assert.ok(Math.abs(measured ** 2 - square) < 1e-12);
    if (alpha < 180) assert.ok(measured > 0);
    else if (alpha === 180) assert.equal(format(measured, 3), '0');
    else assert.ok(measured < 0);
  }
});

test('treasure setup describes the loop, short sets, mistakes and the optional two-player action', () => {
  const vault = renderToStaticMarkup(
    <GamesView
      {...props}
      initialMode="treasure"
      topicIds={['phy-measure']}
      onTreasureDuel={noop}
    />,
  );
  assert.match(vault, /Формул у наборі — 3/);
  assert.match(vault, /гра завершиться раніше/);
  assert.match(vault, /Повторюються лише помилки/);
  assert.match(vault, /Кожні 3 правильні відповіді/);
  assert.match(vault, /Зіграти вдвох/);
  assert.doesNotMatch(vault, /поспіль|наприкінці гри відкри|За 8 завдань/);
});

test('treasure banks the net score once per duel, preserving purchases and previous records', () => {
  const start = loadGameProgress('test-treasure');
  const first = reward(start, { type: 'treasure', score: 1010, duel: 'first' });
  assert.equal(first.treasure, 1010);
  assert.equal(first.gold, 50);
  const equipped = reward(first, { type: 'skin', skin: 'emerald' });
  assert.equal(equipped.gold, 0);
  assert.equal(reward(equipped, { type: 'treasure', score: 1010, duel: 'first' }), equipped);
  const second = reward(equipped, { type: 'treasure', score: 60, duel: 'second' });
  assert.equal(second.gold, 3);
  assert.equal(second.treasure, 1010);
  assert.equal(second.skin, 'emerald');
  assert.equal(reward(second, { type: 'treasure', score: 1010, duel: 'first' }), second);
  assert.equal(reward(second, { type: 'treasure', score: -50 }), second);
  assert.equal(reward(second, { type: 'treasure', score: 0 }), second);
  const solo = reward(second, { type: 'treasure', score: 80 });
  assert.equal(reward(solo, { type: 'treasure', score: 80 }).gold, 11);
});
