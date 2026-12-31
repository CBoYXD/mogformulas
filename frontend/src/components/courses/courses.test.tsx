import { strict as assert } from 'node:assert';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { ALL_FORMULAS, FORMULA_MAP } from '../../data/formulas';
import { TOPICS } from '../../data/topics';
import { splitDisplayLatex } from '../../engine/conditionLatex';
import { radianLabel } from './AngleLab';
import { riemann } from './CalculusLab';
import { lensImage } from './PhysicsLab';
import {
  COURSES,
  courseMap,
  mainFormula,
  positionFor,
  resolvePosition,
} from '../../data/courses/curriculum';
import { displayedAnswer, isCorrect, parseNumber } from '../../data/courses/model';
import { loadProgress, resetCourseProgress, saveProgress } from '../../services/courseProgress';
import { completion, lessonKey, nextReview } from '../../engine/progress/lessons';
import { CoursesView } from './CoursesView';

test('every topic has a course and every reference opens its own lesson', () => {
  assert.equal(COURSES.length, TOPICS.length);
  assert.equal(COURSES.flatMap((c) => c.formulas).length, ALL_FORMULAS.length);
  for (const course of COURSES) {
    assert.ok(course.lessons.length >= 2, course.title);
    assert.equal(new Set(course.lessons.map((l) => l.id)).size, course.lessons.length, course.id);
    assert.ok(
      course.lessons.some((l) => l.diagram),
      course.title,
    );
    for (const formula of course.formulas) {
      const position = positionFor(undefined, formula.id);
      assert.equal(position?.section, 'formulas');
      const resolved = resolvePosition(position);
      assert.equal(resolved?.course.id, course.id);
      assert.ok(resolved?.lesson.references?.includes(formula.id), formula.id);
    }
    for (const lesson of course.lessons) {
      for (const id of lesson.references ?? []) assert.ok(FORMULA_MAP[id], id);
      assert.ok(
        course.formulas.some((card) => card.id === mainFormula(lesson)),
        lesson.title,
      );
      assert.ok(lesson.oral[0].includes('?') && lesson.oral[1].length > 15, lesson.title);
      assert.ok(lesson.task[0] && lesson.diagram, lesson.title);
      assert.ok(lesson.idea && lesson.memory && lesson.caution && lesson.rule, lesson.title);
      assert.ok(
        lesson.why.length >= 2 && lesson.example.length >= 2 && lesson.quiz.length >= 2,
        lesson.title,
      );
      for (const q of lesson.quiz) {
        assert.ok(q.prompt && q.hint && q.explanation, q.prompt);
        assert.ok(q.formulaId && FORMULA_MAP[q.formulaId], q.prompt);
        assert.ok(isCorrect(q, q.answer), q.prompt);
        assert.ok(isCorrect(q, displayedAnswer(q)), q.prompt);
        if (q.options) {
          assert.equal(new Set(q.options).size, q.options.length, q.prompt);
          assert.equal(q.options.filter((answer) => isCorrect(q, answer)).length, 1, q.prompt);
        }
      }
    }
  }
  assert.equal(positionFor('missing'), undefined);
  assert.equal(
    resolvePosition({ topicId: 'alg-integ', lessonId: 'missing', section: 'check' }),
    undefined,
  );
});

test('review routes cover the strengthened trigonometric and integral cards', () => {
  for (const [id, lesson] of [
    ['m-trig-a8', 'double-cos'],
    ['m-trig-a9', 'double-cos'],
    ['m-ext-4', 'half'],
    ['m-trig-a27', 'half'],
    ['m-trig-a28', 'half'],
    ['m-trig-a29', 'double-sin'],
    ['m-int-18', 'substitution'],
    ['m-int-19', 'parts'],
    ['m-int-20', 'rational'],
  ]) {
    assert.equal(positionFor(undefined, id)?.lessonId, lesson);
  }
  const parts = courseMap.get('alg-integ')!.lessons.find((l) => l.id === 'parts')!;
  assert.equal(parts.quiz.length, 6);
  assert.equal(parts.quiz[4].answer, 'e^x(x-1)+C');
});

test('all lesson expressions render through the same segmenter as the interface', () => {
  for (const course of COURSES)
    for (const l of course.lessons) {
      const expressions = [
        l.rule,
        l.task[1],
        ...l.why.map((s) => s[1]),
        ...l.example.map((s) => s[1]),
        ...l.quiz.flatMap((q) => [q.math, ...(q.options ?? [])]),
      ];
      for (const e of expressions)
        if (e) {
          for (const segment of splitDisplayLatex(e)) {
            assert.doesNotThrow(
              () =>
                katex.renderToString(segment, {
                  throwOnError: true,
                  strict: false,
                  displayMode: true,
                }),
              l.title + ' ' + segment,
            );
          }
        }
    }
});

test('signed fractions and Ukrainian decimals work without evaluating code', () => {
  assert.equal(parseNumber(' −7 / 25 '), -7 / 25);
  assert.equal(parseNumber('3,5'), 3.5);
  assert.equal(parseNumber('-.5'), -0.5);
  for (const value of [
    '',
    ' ',
    '/',
    '1/0',
    '1//2',
    '4.0.2',
    'NaN',
    '1+1',
    '0x1',
    'Infinity',
    'Math.sin(2)',
  ]) {
    assert.equal(parseNumber(value), undefined, value);
  }
});

test('diagrams preserve half-angle revolutions, signed areas and focal distances', () => {
  assert.equal(radianLabel(0), '0');
  assert.equal(radianLabel(30), 'π/6');
  assert.equal(radianLabel(420), '7π/3');
  assert.equal(radianLabel(720), '4π');
  assert.equal(riemann(0, 0, 2, 4).sum, 1.5);
  assert.equal(riemann(0, 0, 2, 4).exact, 2);
  assert.equal(riemann(0, 0, 2, 4, true).sum, 2);
  assert.equal(riemann(3, 0, 2, 4, true).sum, 0);
  const square = riemann(1, 0, 2, 70);
  assert.ok(Math.abs(square.exact - square.sum) < Math.abs(square.exact - riemann(1, 0, 2, 4).sum));
  assert.equal(lensImage(10, 30), 15);
  assert.equal(lensImage(10, 20), 20);
});

test('spaced review is lesson-specific and cannot skip intervals by repeated clicks', () => {
  const first = nextReview(undefined, true, 0);
  assert.equal(first.due, 86400000);
  const replay = nextReview(first, true, 5000);
  assert.equal(replay.due, first.due);
  assert.equal(replay.passes, 1);
  assert.equal(nextReview(first, true, first.due).due, first.due + 4 * 86400000);
  const assisted = nextReview(first, false, 5000);
  assert.equal(assisted.passes, 0);
  assert.equal(assisted.due, 5000 + 6 * 3600000);
  const progress = { reviews: { [lessonKey('alg-integ', 'parts')]: first } };
  assert.equal(completion(courseMap.get('alg-integ')!, progress), 1);
  assert.equal(completion(courseMap.get('alg-trig-adv')!, progress), 0);
});

test('lesson storage stays separate between users, supports reset and tolerates malformed values', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    },
  });
  try {
    const progress = {
      reviews: { [lessonKey('alg-integ', 'parts')]: nextReview(undefined, true, 0) },
      last: positionFor('alg-integ'),
    };
    assert.ok(saveProgress(progress, 'alice'));
    assert.deepEqual(loadProgress('alice'), progress);
    assert.deepEqual(loadProgress('bob'), { reviews: {} });
    assert.deepEqual(loadProgress(), { reviews: {} });
    assert.ok(saveProgress(progress, 'bob'));
    resetCourseProgress('alice');
    assert.deepEqual(loadProgress('alice'), { reviews: {} });
    assert.deepEqual(loadProgress('bob'), progress);
    map.set('mogformulas.courses.v1', '{');
    assert.deepEqual(loadProgress(), { reviews: {} });
    map.set(
      'mogformulas.courses.v1',
      JSON.stringify({
        last: { section: 'evil' },
        reviews: {
          'topic/test': {},
          bad: 'wrong',
          'topic/date': { due: 1e50, passes: 1, completed: 1 },
        },
      }),
    );
    assert.deepEqual(loadProgress(), { reviews: {} });
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('render all explanations, diagrams and question screens without network or invalid markup', () => {
  const callbacks = { onAsk: () => {}, onPractice: () => {} };
  for (const c of COURSES)
    for (const l of c.lessons) {
      for (const section of ['explain', 'example', 'check', 'formulas'] as const) {
        const html = renderToStaticMarkup(
          <CoursesView {...callbacks} position={{ topicId: c.id, lessonId: l.id, section }} />,
        );
        assert.doesNotMatch(html, /katex-error|NaN|undefined|Infinity/, l.title);
        if (section === 'explain' && l.diagram)
          assert.match(html, /aria-label="Інтерактивна модель"/, l.title);
        if (section === 'example') assert.match(html, /Задача.*Розв’язання/s, l.title);
        if (section === 'formulas') assert.match(html, /Формула з теми/, l.title);
        if (section === 'check') assert.match(html, /Крок 1 з /, l.title);
      }
    }
});
