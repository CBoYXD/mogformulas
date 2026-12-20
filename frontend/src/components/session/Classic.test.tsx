import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { CORE_FORMULA_MAP } from '../../data/curatedCatalog';
import { matchesAssembly } from '../../engine/assembly';
import { generateSessionTasks } from '../../engine/taskGenerator';
import { GameSessionView } from '../GameSessionView';
import RecallCard from './RecallCard';
import { identities } from '../progress/TrigTree';
import { courseMap } from '../../data/courses/curriculum';

const noop = () => {};
const tasks = generateSessionTasks({
  now: 1_790_000_000_000,
  world: 'classic',
  sessionType: 'training',
  seed: 23,
  topicIds: ['alg-trig-adv'],
  srs: {},
});

test('classic practice has no game stage, timer, powerups or score', () => {
  for (const task of tasks.slice(0, 3)) {
    const html = renderToStaticMarkup(
      <GameSessionView
        world="classic"
        paused={false}
        sessionType="training"
        tasks={[task]}
        onRecordFormulaResult={noop}
        onProgress={noop}
        onReview={noop}
        onAsk={noop}
        onOpenDuels={noop}
        onExit={noop}
        onPlayAgain={noop}
      />,
    );
    assert.match(html, /Класика/);
    assert.match(html, /Самоперевірка формули/);
    assert.doesNotMatch(
      html,
      /крок 2|підказк|складність ×|таймер|>час<|очк[иі]|серія|житт[яі]|помічник|<canvas|role="timer"/i,
    );
  }
});

test('free recall withholds the solution and has no option to send the writing to a server', () => {
  const task = tasks[1];
  const html = renderToStaticMarkup(
    <RecallCard task={task} feedback={null} onRate={noop} onNext={noop} onAssemble={noop} />,
  );
  assert.match(html, /<canvas/);
  assert.match(html, /Звірити зі зразком/);
  assert.match(html, /Зібрати з блоків/);
  assert.doesNotMatch(html, /Збігається|Треба повторити|Додати до чату|Зразок для самоперевірки/);
  assert.ok(!html.includes(task.answerDisplayLatex!));
});

test('reordered sums and factors are accepted while incorrect signs and arguments are rejected', () => {
  const target = CORE_FORMULA_MAP['m-trig-a7'].rhsTokens;
  assert.equal(matchesAssembly([target[0], target[2], target[1]], target), true);
  assert.equal(matchesAssembly([target[1], target[0], target[2]], target), false);
  assert.equal(matchesAssembly(['b', '+', 'a'], ['a', '+', 'b']), true);
  assert.equal(matchesAssembly(['b', '-', 'a'], ['a', '-', 'b']), false);
  assert.equal(matchesAssembly(['a', '+', 'a'], ['a', '+', 'b']), false);
  assert.equal(matchesAssembly(['a', '-'], ['a', '-', 'b']), false);
  assert.equal(matchesAssembly(['a', '-', 'b'], ['b', '-', 'a'], false), true);
});

test('every identity in the derivation map has a valid expression, dependencies, response and matching lesson', () => {
  const seen = new Set<string>();
  for (const item of identities) {
    assert.ok(!seen.has(item.id));
    assert.ok(
      item.from.every((id) => seen.has(id)),
      item.id,
    );
    seen.add(item.id);
    const topic = ['circle', 'identity'].includes(item.id) ? 'alg-trig-base' : 'alg-trig-adv';
    assert.ok(
      courseMap.get(topic)?.lessons.some((l) => l.id === item.id),
      item.id,
    );
    assert.equal(item.choices.filter((c) => c === item.answer).length, 1);
    katex.renderToString(item.math, { throwOnError: true, strict: 'error' });
  }
});
