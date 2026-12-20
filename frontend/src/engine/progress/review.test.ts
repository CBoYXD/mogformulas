import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORE_FORMULA_MAP, CORE_FORMULAS, STUDY_CARDS } from '../../data/curatedCatalog';
import { FORMULA_MAP } from '../../data/formulas';
import { generateSessionTasks } from '../taskGenerator';
import { PROBLEM_TEMPLATES } from '../problemGenerator';
import { createRng } from '../prng';
import { reviewRecord, reviewQueues, reviewDetails, mistakeLabel } from './review';
import { dailyPlan, activity, localDay } from './plan';
import type { SrsMap } from '../../types/curriculum';
import { skillReport } from './skills';
import { recordDuel, recordMinute } from '../../services/battleReview';
import type { RecordReview } from './review';
import type { BattleView } from '../../types/battle';

const now = new Date(2026, 11, 20, 11).valueOf();
const id = 'm-trig-a9';
const mistake = { kind: 'choice', answer: '1-2 cos^2 x', expected: '1-2 sin^2 x' } as const;
const wrong = reviewRecord(undefined, id, false, 4300, mistake, now);
const select = (srs: SrsMap, ids: string[]) =>
  generateSessionTasks({
    now,
    world: 'classic',
    topicIds: [],
    reviewIds: ids,
    sessionType: 'training',
    seed: 7291,
    srs,
  });

test('diagnosis keeps the wrong answer and the entry leaves the active queue after two correct attempts', () => {
  let record = wrong;
  assert.equal(mistakeLabel(record.lastMistake), 'Синус і косинус');
  assert.equal(mistakeLabel({ ...record.lastMistake!, answer: '1+2 sin^2 x' }), 'Знак у виразі');
  for (let i = 0; i < 3; i++) {
    const queues = reviewQueues(CORE_FORMULAS, { [id]: record }, now);
    assert.equal(queues.active.length, i === 2 ? 0 : 1);
    assert.equal(queues.mistakes.length, 1);
    assert.equal(record.lastMistake?.answer, mistake.answer);
    record = reviewRecord(record, id, true, 5300, { kind: 'assemble' }, now + i + 1);
  }
  assert.equal(reviewQueues(CORE_FORMULAS, { [id]: wrong }, now + 21600000).due.length, 1);
  assert.equal(reviewQueues(CORE_FORMULAS, { [id]: wrong }, now + 21599999).due.length, 0);
});

test('the daily target counts unique cards in selected topics, the chart counts every answer', () => {
  let record = wrong;
  for (let i = 1; i < 42; i++)
    record = reviewRecord(record, id, true, 4100, { kind: 'game' }, now + i);
  const srs = { [id]: record };
  const daily = dailyPlan({ goal: 5, topic: 'alg-trig-adv' }, srs, now + 100);
  assert.equal(daily.done, 1);
  assert.equal(daily.pending.length, 4);
  assert.ok(daily.pending.every((f) => f.topicId === 'alg-trig-adv' && f.id !== id));
  assert.equal(dailyPlan({ goal: 5, topic: 'alg-integ' }, srs, now + 100).done, 0);
  assert.equal(dailyPlan({ goal: 5, topic: '' }, srs, localDay(now, 1)).done, 0);
  assert.deepEqual(activity(srs, now + 100)[6], { at: localDay(now), total: 42, correct: 41 });
  assert.equal(
    activity(srs, localDay(now, 7)).reduce((n, d) => n + d.total, 0),
    0,
  );
});

test('focused practice deduplicates IDs, uses the correct order, and tracks the selected tokens', () => {
  const tasks = select({ [id]: wrong }, [id, id, 'missing', 'm-int-19']);
  assert.deepEqual(
    tasks.map((t) => t.formulaId),
    [id, 'm-int-19'],
  );
  assert.equal(tasks[0].kind, 'assemble');
  const detail = reviewDetails(tasks[0], undefined, '', [1, 0]);
  assert.equal(detail.answer, tasks[0].tokens![1] + ' ' + tasks[0].tokens![0]);
  assert.equal(detail.expected, tasks[0].correctSequence!.join(' '));
  const choice = tasks[1].options![2];
  assert.equal(reviewDetails(tasks[1], choice.id, '', []).answer, choice.label);
});

test('procedural problems point at a real card from the right topic and regenerate the same skill', () => {
  for (const t of PROBLEM_TEMPLATES) {
    for (const seed of [39, 919]) {
      const spec = t.build(createRng(seed), 'medium');
      const key = spec.formulaId!;
      assert.equal(FORMULA_MAP[key]?.topicId, t.topicId, t.id);
      const record = reviewRecord(
        undefined,
        key,
        false,
        7800,
        { kind: 'calculation', templateId: t.id, promptLatex: spec.promptLatex },
        now,
      );
      const [next] = select({ [key]: record }, [key]);
      assert.equal(next.formulaId, key, t.id);
      assert.equal(next.id, 'prob-0-' + t.id, t.id);
    }
  }
  const expected: Record<string, string> = {
    'trig-double-cos': 'm-trig-a9',
    'trig-half-sign': 'm-ext-4',
    'int-parts-exp': 'm-int-19',
    'deriv-point': 'm-der-2',
    'phy-stat-pressure': 'p-stat-3',
    'phy-cons-ke': 'p-cons-4',
    'phy-opt-lens': 'p-opt-2',
  };
  for (const [name, card] of Object.entries(expected))
    assert.equal(
      PROBLEM_TEMPLATES.find((item) => item.id === name)!.build(createRng(2), 'medium').formulaId,
      card,
    );
});

test('half-angle exercise chooses sign and magnitude correctly over all quadrants', () => {
  const t = PROBLEM_TEMPLATES.find((template) => template.id === 'trig-half-sign')!;
  const variants = new Set<string>();
  for (let seed = 1; seed <= 500; seed++) {
    const q = t.build(createRng(seed), 'hard');
    const angle = Number(q.promptLatex?.match(/=(\d+)/)?.[1]);
    const fn = q.promptLatex?.includes('cos') ? Math.cos : Math.sin;
    const n = q.answer.includes('{3}') ? 3 : q.answer.includes('sqrt') ? 2 : 1;
    const actual = ((q.answer.startsWith('-') ? -1 : 1) * Math.sqrt(n)) / 2;
    assert.ok(Math.abs(actual - fn((angle * Math.PI) / 360)) < 1e-8, q.promptLatex);
    variants.add(q.promptLatex!);
  }
  assert.equal(variants.size, 24);
});

test('recognition practice suggests free recall, while a correct reproduction retires the suggestion', () => {
  const record = reviewRecord(wrong, id, true, 4200, { kind: 'game' }, now + 400);
  const seen = [CORE_FORMULA_MAP[id]];
  const report = skillReport(seen, { [id]: record });
  assert.equal(report.recall[0].id, id);
  assert.deepEqual(
    report.rows.map((r) => r.accuracy),
    [50, null, null, null],
  );
  const failed = reviewRecord(record, id, false, 5100, { kind: 'recall' }, now + 1000);
  assert.equal(mistakeLabel(failed.lastMistake), 'Не вдалося пригадати');
  const passed = reviewRecord(failed, id, true, 8000, { kind: 'recall' }, now + 2900);
  const done = skillReport(seen, { [id]: passed });
  assert.equal(done.recall.length, 0);
  assert.deepEqual(
    done.rows.map((r) => r.accuracy),
    [50, 50, null, null],
  );
  assert.deepEqual(
    skillReport(seen, { [id]: { ...passed, skills: undefined } }).rows.map((r) => r.total),
    [0, 0, 0, 0],
  );
});

test('targeted recall offers blocks for precisely the requested cards, bypassing prior calculation errors', () => {
  assert.deepEqual(select({}, []), []);
  assert.deepEqual(select({}, ['invalid', '__proto__']), []);
  const ids = [id, 'm-int-19', 'm-fsu-11'];
  const srs = {
    [id]: reviewRecord(
      undefined,
      id,
      false,
      4200,
      { kind: 'calculation', templateId: 'trig-double-cos' },
      now,
    ),
  };
  const tasks = generateSessionTasks({
    now,
    world: 'classic',
    topicIds: [],
    reviewIds: ids,
    assembleOnly: true,
    sessionType: 'training',
    seed: 42,
    srs,
  });
  assert.deepEqual(
    tasks.map((t) => t.formulaId),
    ids,
  );
  assert.ok(tasks.every((t) => t.kind === 'assemble'));
  assert.equal(reviewDetails(tasks[2], undefined, '', []).kind, 'choice');
  assert.ok(tasks[0].correctSequence!.length > 1);
  assert.equal(reviewDetails(tasks[0], undefined, '', []).kind, 'assemble');
});

test('only final personal duel results with known cards are recorded, once per profile even on reload', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => map.get(k), setItem: (k: string, v: string) => map.set(k, v) },
  });
  try {
    const results: Parameters<RecordReview>[] = [];
    const append: RecordReview = (...args) => results.push(args);
    const item = { stem: 'Косинус', given: '$1$', expected: '$2$', elapsedMs: 3678, formulaId: id };
    const duel: Pick<BattleView, 'roomCode' | 'seed' | 'status' | 'reviews'> = {
      status: 'finished',
      seed: 13,
      roomCode: 'ABC123',
      reviews: [
        item,
        { ...item, formulaId: 'bogus' },
        { ...item, formulaId: null },
        { ...item, given: null, expected: '17' },
      ],
    };
    recordDuel({ ...duel, status: 'playing' }, 'account-a', append);
    recordDuel({ ...duel, reviews: undefined }, 'account-a', append);
    assert.equal(results.length, 0);
    recordDuel(duel, 'account-a', append);
    recordDuel(duel, 'account-a', append);
    assert.deepEqual(results, [
      [id, false, 3678, '1', '2', 'Косинус', 'choice'],
      [id, false, 3678, 'Час вичерпано', '17', 'Косинус', 'calculation'],
    ]);
    recordDuel(duel, 'account-b', append);
    assert.equal(results.length, 4);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('ranked minute imports finished attempts once with no assumed response speed', () => {
  const results: Parameters<RecordReview>[] = [];
  const append: RecordReview = (...args) => results.push(args);
  const item = { text: 'Чому дорівнює cos 0?', given: '1', expected: '1', formulaId: id };
  const state = { day: '2026-12-21', reviews: [item, { ...item, given: '0' }], prompt: null };
  recordMinute({ ...state, prompt: { text: 'in progress', choices: [] } }, 'student', append);
  assert.equal(results.length, 0);
  recordMinute(state, 'student', append);
  recordMinute(state, 'student', append);
  assert.deepEqual(
    results.map((a) => a.slice(0, 5)),
    [
      [id, true, null, '1', '1'],
      [id, false, null, '0', '1'],
    ],
  );
  assert.equal(reviewRecord(undefined, id, true, null, { kind: 'calculation' }, now).ease, 2.5);
});

test('trig table values share their course, plan and review topic without entering the exam pool', () => {
  const table = STUDY_CARDS.filter((f) => f.id.startsWith('m-trig-t'));
  assert.equal(table.length, 38);
  for (const card of table) {
    assert.equal(card.topicId, 'alg-trig-base');
    assert.equal(CORE_FORMULA_MAP[card.id], undefined);
    assert.equal(select({}, [card.id])[0].topicId, card.topicId);
  }
  const trig = dailyPlan({ goal: 10, topic: 'alg-trig-base' }, { [table[0].id]: wrong }, now);
  assert.equal(trig.done, 1);
  const triangle = dailyPlan({ goal: 10, topic: 'geo-tri' }, { [table[0].id]: wrong }, now);
  assert.equal(triangle.done, 0);
});

test('classic priority crosses the due date on the supplied clock without changing earlier decks', () => {
  const card = CORE_FORMULAS.find((f) => f.id === 'm-fsu-1')!;
  const answered = reviewRecord(undefined, card.id, true, 2200, { kind: 'choice' }, now);
  const params = {
    world: 'classic',
    sessionType: 'training',
    topicIds: [card.topicId],
    seed: 527,
    srs: { [card.id]: answered },
  } as const;
  const order = (at: number) =>
    generateSessionTasks({ ...params, topicIds: [...params.topicIds], now: at }).map(
      (t) => t.formulaId,
    );
  const early = order(answered.nextReviewAt - 1);
  assert.notEqual(early[0], card.id);
  assert.equal(order(answered.nextReviewAt)[0], card.id);
  assert.deepEqual(order(answered.nextReviewAt - 1), early);
});
