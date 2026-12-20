import assert from 'node:assert/strict';
import test from 'node:test';
import katex from 'katex';
import {
  CORE_FORMULAS,
  STUDY_CARDS,
  getStudyCard,
  studyCardsByTopic,
} from '../../../data/curatedCatalog';
import { answerKey, sameAnswer } from '../../../engine/formulaContract';
import { createRng } from '../../../engine/prng';
import { reviewRecord } from '../../../engine/progress/review';
import { assembled, correctBlocks, formulaBlocks, makeBlocks, type BlockTask } from './blocks';
import { conditionPrompts } from './conditions';
import { contrasts } from './contrasts';
import { grade } from './grade';
import { canMatch, neighbours, titleOf } from './neighbours';
import { createPlan, initialSettings, makeTask, poolFor, STUDY_TOPICS } from './tasks';

function solution(task: BlockTask) {
  const picked: number[] = [];
  for (const gap of task.gaps) {
    const tile = task.tiles.findIndex((part, i) => part === task.parts[gap] && !picked.includes(i));
    assert.ok(tile >= 0);
    picked.push(tile);
  }
  return picked;
}

test('a marathon visits the entire chosen topic exactly once, including non-classic cards', () => {
  assert.equal(STUDY_CARDS.length, 616);
  assert.equal(CORE_FORMULAS.length, 480);
  assert.equal(STUDY_TOPICS.length, 39);
  const seen = new Set<string>();
  for (const { id } of STUDY_TOPICS) {
    const settings = initialSettings('marathon', id);
    const plan = createPlan('marathon', settings, 42, {}, [])!;
    const expected = new Set(STUDY_CARDS.filter((c) => c.topicId === id).map((c) => c.id));
    assert.equal(plan.total, expected.size);
    assert.equal(plan.topicId, id);
    for (const t of plan.tasks) {
      assert.ok(t.mode === 'marathon' && expected.delete(t.card.id));
      seen.add(t.card.id);
      assert.equal(t.options.length, 4);
      assert.equal(new Set(t.options.map((o) => answerKey(o.value))).size, 4, t.card.id);
      assert.equal(t.options[t.correct].value, t.card.latex);
      assert.ok(t.options.some((o) => o.value === t.card.wrongLatex));
      assert.equal(grade(t, { type: 'choice', index: t.correct }, 700, false)?.[0].correct, true);
    }
    assert.equal(expected.size, 0);
  }
  assert.equal(seen.size, STUDY_CARDS.length);
  const all = { ...initialSettings('marathon'), topicId: '' };
  assert.equal(createPlan('marathon', all, 24, {}, []), undefined);
});

test('the blocks of every formula can be rendered and solved without reusing a tile', () => {
  const rng = createRng(3033);
  const fragments = new Set<string>();
  for (const card of STUDY_CARDS) {
    for (const mode of ['missing', 'builder'] as const) {
      const t = makeBlocks(card, mode, 2, rng);
      assert.ok(t.parts.length >= 3, card.id);
      assert.equal(answerKey(t.parts.join(' ')), answerKey(card.latex), card.id);
      assert.equal(
        t.gaps.length,
        mode === 'builder' ? t.parts.filter((part) => !part.startsWith(',')).length : 2,
      );
      assert.equal(t.tiles.length - t.gaps.length, mode === 'builder' ? 2 : 3);
      for (const tile of [...t.parts, ...t.tiles]) fragments.add(tile);
      const chosen = solution(t);
      assert.deepEqual(assembled(t, chosen), t.parts);
      assert.ok(correctBlocks(t, assembled(t, chosen)!));
      const decoy = t.tiles.findIndex((_, i) => !chosen.includes(i));
      assert.ok(!correctBlocks(t, assembled(t, [decoy, ...chosen.slice(1)])!));
      const inOrder = assembled(
        t,
        t.gaps.map((_, i) => i),
      )!;
      assert.ok(!correctBlocks(t, inOrder), card.id);
    }
  }
  for (const latex of fragments) {
    katex.renderToString(latex, { throwOnError: true, strict: false, trust: false });
  }
});

test('builder preserves repeated signs, accepts reordered terms and rejects broken submissions', () => {
  const card = getStudyCard('m-fsu-1')!;
  const t = makeBlocks(card, 'builder', 1, createRng(13));
  const picked = solution(t);
  assert.equal(t.tiles.filter((part) => part === '+').length, 2);
  assert.equal(assembled(t, picked.slice(1)), null);
  assert.equal(assembled(t, [picked[1], ...picked.slice(1)]), null);
  assert.equal(assembled(t, [-1, ...picked.slice(1)]), null);
  const accepts = (s: string) => correctBlocks(t, formulaBlocks(s));
  assert.ok(accepts('b^2 + 2ab + a^2 = (a + b)^2'));
  assert.ok(!accepts('b^2 + 2ab = a^2 + (a + b)^2'));
  assert.ok(!accepts('b^2 + 2ab - a^2 = (a + b)^2'));
  assert.ok(!correctBlocks(t, ['+', 'a^2', '+', '2ab', 'b^2', '=', '(a + b)^2']));
});

test('the reverse questions ask for a title, meaning or applicable condition with one known answer', () => {
  const variants = new Set<string>();
  const rng = createRng(621);
  for (const card of STUDY_CARDS) {
    const task = makeTask('reverse', card, initialSettings('reverse'), rng, {});
    assert.ok(task.mode === 'reverse');
    variants.add(task.variant);
    assert.equal(new Set(task.options.map((o) => o.value)).size, 4, card.id);
    const expected =
      task.variant === 'condition'
        ? conditionPrompts[card.id].answers[0]
        : task.variant === 'purpose'
          ? card.detectiveClue
          : titleOf(card);
    assert.equal(task.options[task.correct].value, expected);
  }
  assert.deepEqual(variants, new Set(['name', 'purpose', 'condition']));
  for (const [id, prompt] of Object.entries(conditionPrompts)) {
    assert.ok(getStudyCard(id));
    assert.equal(new Set(prompt.answers).size, 4);
  }
});

test('twins respect equivalence families, use authored contrasts and respond to recorded mistakes', () => {
  const rng = createRng(4);
  const settings = initialSettings('twins', 'alg-fsu');
  for (const card of STUDY_CARDS) {
    const task = makeTask('twins', card, settings, rng, {});
    assert.ok(task.mode === 'twins');
    const opposite = task.options[1 - task.correct];
    assert.equal(task.options.length, 2);
    assert.equal(task.options[task.correct].value, card.latex);
    assert.ok(!sameAnswer(card, getStudyCard(opposite.formulaId)!));
  }
  for (const [left, right] of contrasts) {
    assert.ok(!sameAnswer(getStudyCard(left)!, getStudyCard(right)!));
  }
  const square = getStudyCard('m-fsu-1')!;
  const cube = getStudyCard('m-fsu-4')!;
  assert.equal(neighbours(square, rng, [], true)[0].card.id, 'm-fsu-2');
  const wrong = reviewRecord(
    undefined,
    square.id,
    false,
    400,
    { kind: 'reverse', answer: cube.title },
    1000,
    { confusedWith: cube.id },
  );
  const plan = createPlan('twins', settings, 26, { [square.id]: wrong }, [])!;
  const task = plan.tasks[0];
  assert.ok(task.mode === 'twins' && task.personal);
  assert.equal(task.card.id, square.id);
  assert.equal(task.options[1 - task.correct].value, cube.latex);
  const attempts = grade(task, { type: 'choice', index: 1 - task.correct }, 90, false)!;
  assert.equal(attempts[0].evidence.confusedWith, cube.id);
  assert.equal(attempts[0].answer, cube.latex);
  assert.equal(
    neighbours(
      square,
      rng,
      [{ answer: 'not a formula', formulaId: '__proto__', count: 50 }],
      true,
    )[0].personal,
    false,
  );
});

test('truth alternates authored errors with correct statements and seeded settings are reproducible', () => {
  const settings = initialSettings('truth', 'alg-fsu');
  const plan = createPlan('truth', settings, 1, {}, [])!;
  assert.deepEqual(createPlan('truth', settings, 1, {}, []), plan);
  assert.equal(plan.tasks.filter((t) => t.mode === 'truth' && t.genuine).length, 3);
  const rng = createRng(6);
  for (const card of STUDY_CARDS) {
    const task = makeTask('truth', card, settings, rng, {}, false);
    assert.ok(task.mode === 'truth');
    assert.equal(task.shown, card.wrongLatex);
    assert.notEqual(answerKey(task.shown), answerKey(card.latex), card.id);
    assert.ok(grade(task, { type: 'truth', selected: false }, 40, false)![0].correct);
  }
});

test('every topic can produce a playable pairs board with no equivalent names or expressions', () => {
  for (const { id } of STUDY_TOPICS) {
    const task = createPlan('pairs', initialSettings('pairs', id), 7, {}, [])!.tasks[0];
    assert.ok(task.mode === 'pairs' && task.names.length >= 2);
    assert.deepEqual(new Set(task.names), new Set(task.expressions));
    assert.notDeepEqual(task.names, task.expressions);
    for (const [i, left] of task.names.entries()) {
      for (const right of task.names.slice(i + 1)) assert.ok(canMatch(left, right));
    }
  }
});

test('topic filters, passport shortcuts and untrusted deep links keep the intended scope', () => {
  const focus = 'm-trig-a8';
  const card = getStudyCard(focus)!;
  const weak = reviewRecord(undefined, focus, false, 900, { kind: 'choice' }, 1200);
  assert.deepEqual(poolFor('weak', [], { [focus]: weak }), [card]);
  assert.deepEqual(poolFor('mine', [card.topicId], {}), studyCardsByTopic(card.topicId));
  for (const subject of ['math', 'physics']) {
    assert.deepEqual(
      poolFor(subject, [], {}),
      STUDY_CARDS.filter((c) => c.subject === subject),
    );
  }
  const settings = initialSettings('missing', 'phy-dc', focus);
  assert.equal(settings.topicId, card.topicId);
  const direct = createPlan('missing', settings, 1, {}, [], focus)!;
  const task = direct.tasks[0];
  assert.ok(task.mode === 'missing');
  assert.equal(direct.total, 1);
  assert.equal(task.card.id, focus);
  assert.equal(task.previewMs, 0);
  assert.equal(task.gaps.length, 1);
  assert.equal(initialSettings('missing', 'bogus', '__proto__').topicId, '');
  assert.equal(createPlan('truth', { ...settings, topicId: 'weak' }, 1, {}, []), undefined);
  assert.equal(
    createPlan('pairs', { ...settings, topicId: 'weak' }, 1, { [focus]: weak }, []),
    undefined,
  );
});

test('mistakes from earlier right-side-only questions can promote a safe neighbour', () => {
  const target = getStudyCard('m-fsu-1')!;
  const cube = getStudyCard('m-fsu-4')!;
  const history = [{ answer: cube.rhsTokens.join(' '), count: 4 }];
  const candidate = neighbours(target, createRng(14), history, true)[0];
  assert.ok(candidate.personal);
  assert.equal(candidate.card.id, cube.id);
  const task = makeBlocks(
    target,
    'builder',
    1,
    createRng(14),
    ['(a + b)^2 = a^3 + ab + malicious'],
    [cube],
  );
  assert.ok(task.tiles.includes('a^3'));
  assert.ok(!task.tiles.includes('malicious'));
});

test('a pair of equivalent expressions in a personal review queue cannot start an unsolvable board', () => {
  const weak = Object.fromEntries(
    ['m-trig-a27', 'm-trig-a28'].map((id) => [
      id,
      reviewRecord(undefined, id, false, 120, { kind: 'choice' }, 1200),
    ]),
  );
  const settings = { ...initialSettings('pairs'), topicId: 'weak' };
  assert.equal(createPlan('pairs', settings, 20, weak, []), undefined);
  weak['m-trig-a12'] = reviewRecord(undefined, 'm-trig-a12', false, 300, { kind: 'truth' }, 1400);
  const ready = createPlan('pairs', settings, 20, weak, [])!;
  assert.equal(ready.total, 2);
});

test('builder keeps punctuation off tiles and permits reordered equalities or hypotheses', () => {
  const linear = makeBlocks(
    getStudyCard('m-lin-10')!,
    'builder',
    1,
    createRng(272),
    [],
    [getStudyCard('m-lin-9')!],
  );
  assert.ok(linear.tiles.every((tile) => !tile.includes('\\;') && !tile.endsWith(',')));
  const proof = [...linear.parts];
  [proof[0], proof[2]] = [proof[2], proof[0]];
  assert.ok(correctBlocks(linear, proof));
  [proof[0], proof[proof.length - 1]] = [proof[proof.length - 1], proof[0]];
  assert.ok(!correctBlocks(linear, proof));
  const trig = makeBlocks(getStudyCard('m-trig-a9')!, 'builder', 1, createRng(3));
  const doubleAngle = formulaBlocks('\\cos 2\\alpha = 1 - 2\\sin^2\\alpha = 2\\cos^2\\alpha - 1');
  assert.ok(correctBlocks(trig, doubleAngle));
});

test('a mistaken sign in an inequality records the other domain and an actionable error hint', () => {
  const growth = getStudyCard('m-exp-3')!;
  const decay = getStudyCard('m-exp-4')!;
  const settings = initialSettings('truth');
  const fake = makeTask('truth', growth, settings, createRng(10), {}, false);
  const trueStatement = makeTask('truth', growth, settings, createRng(10), {}, true);
  const error = grade(fake, { type: 'truth', selected: true }, 100, false)![0];
  assert.equal(error.correct, false);
  assert.equal(error.answer, 'Правда');
  assert.equal(error.expected, 'Фейк');
  assert.equal(error.evidence.confusedWith, decay.id);
  assert.equal(error.explanation, growth.errorHint);
  const hit = grade(trueStatement, { type: 'truth', selected: true }, 100, false)![0];
  assert.ok(hit.correct);
  assert.equal(hit.explanation, growth.intuition);
});

test('a real builder error returns the exact wrong coefficient and may be prioritised again', () => {
  const card = getStudyCard('m-fsu-1')!;
  const previous = reviewRecord(
    undefined,
    card.id,
    false,
    123,
    { kind: 'choice', answer: 'ab' },
    2000,
  );
  const task = makeTask('builder', card, initialSettings('builder'), createRng(14), {
    [card.id]: previous,
  });
  assert.ok(task.mode === 'builder');
  const selected = solution(task);
  selected[task.parts.indexOf('2ab')] = task.tiles.indexOf('ab');
  const miss = grade(task, { type: 'blocks', selected }, 540, false)![0];
  assert.equal(miss.correct, false);
  assert.equal(miss.answer, card.wrongLatex);
  assert.equal(miss.expected, card.latex);
  assert.equal(miss.explanation, card.errorHint);
});

test('an earlier cross-topic confusion can connect a derivative and a primitive without injecting an option', () => {
  const target = getStudyCard('m-der-9')!;
  const prior = getStudyCard('m-int-5')!;
  const history = [{ count: 2, answer: prior.latex }];
  const selected = neighbours(target, createRng(129), history, true)[0];
  assert.ok(selected.personal);
  assert.equal(selected.card.id, prior.id);
  assert.ok(neighbours(target, createRng(129)).every((c) => c.card.topicId === target.topicId));
});

test('a mismatched control or partial answer is rejected in each task family', () => {
  for (const mode of ['pairs', 'builder', 'truth', 'twins'] as const) {
    const task = createPlan(mode, initialSettings(mode, 'alg-integ'), 13, {}, [])!.tasks[0];
    assert.equal(grade(task, { type: 'choice', index: 1.5 }, 50, false), undefined);
    assert.equal(grade(task, { type: 'truth', selected: null }, 50, false), undefined);
  }
});

test('the sign follows its term when expanding the square of a difference in another order', () => {
  const square = makeBlocks(getStudyCard('m-fsu-2')!, 'builder', 1, createRng(10));
  assert.ok(correctBlocks(square, formulaBlocks('(a - b)^2 = a^2 + b^2 - 2ab')));
  assert.ok(correctBlocks(square, formulaBlocks('b^2 + a^2 - 2ab = (a - b)^2')));
  assert.ok(!correctBlocks(square, formulaBlocks('(a - b)^2 = a^2 + 2ab - b^2')));
});
