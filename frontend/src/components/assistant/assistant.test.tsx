import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AssistantContent } from './AssistantContent';
import { TutorText } from './TutorText';
import { CORE_FORMULA_MAP } from '../../data/curatedCatalog';
import { createInitialSrsRecord } from '../../engine/srs';
import {
  availability,
  askTutor,
  clearAssistantSession,
  configure,
  connect,
  resumeTutor,
  getConnection,
  preparePhoto,
} from '../../services/tutor';
import {
  inferMode,
  memoryHint,
  recommendations,
  searchGuide,
  tutorContext,
} from '../../engine/assistant/studySupport';

test('the assistant opens directly on AI setup and preserves an unsent question', () => {
  const markup = renderToStaticMarkup(
    <AssistantContent onClose={() => {}} formulaId="m-trig-a9" question="Як запам’ятати?" />,
  );
  assert.match(markup, /ШІ-репетитор/);
  assert.match(markup, /Як запам’ятати/);
  assert.doesNotMatch(markup, /Інструменти помічника|Перевірка|Перевірити у точках|Що перевіряємо/);
  assert.ok(!markup.includes('Чернетка'));
  assert.ok(!markup.includes('Аркуш для розв’язання'));
  assert.ok(!markup.includes('type="password"'));
  assert.ok(!markup.includes('type="file"'));
});

test('the formula guide covers common confusions and prioritizes personal review', () => {
  const trig = CORE_FORMULA_MAP['m-trig-a9'];
  const ohm = CORE_FORMULA_MAP['p-dc-2'];
  assert.ok(searchGuide('КОСИНУС ПОДВІЙНОГО').includes(trig));
  assert.ok(memoryHint(trig).includes('α = 0'));
  assert.ok(tutorContext(trig, 'мій крок').includes(trig.latex));
  assert.ok(!tutorContext(trig, 'мій крок').includes(trig.wrongLatex));
  assert.ok(tutorContext(undefined, 'x'.repeat(4000)).length <= 3000);
  assert.equal(inferMode('Розбери помилку'), 'mistake');
  assert.equal(inferMode('Як запам’ятати?'), 'memory');
  assert.equal(inferMode('План на тиждень'), 'plan');
  const due = {
    ...createInitialSrsRecord(ohm.id, 0),
    lastReviewedAt: 1,
    nextReviewAt: 2,
    wrongCount: 5,
  };
  const list = recommendations({ [ohm.id]: due }, 100);
  assert.equal(list[0], ohm);
  assert.equal(new Set(list).size, 5);
  const targeted = recommendations({}, 100, 'alg-integ');
  assert.ok(targeted.length && targeted.every((f) => f.topicId === 'alg-integ'));
  const foundation = recommendations({}, 100, 'alg-linear');
  assert.ok(foundation.length && foundation.every((f) => f.topicId === 'alg-linear'));
});

test('provider text renders supported math without accepting HTML or arbitrary links', () => {
  const data = renderToStaticMarkup(
    <TutorText
      text={
        '<img src=x> **Крок** $x^2$ $$\\sqrt{x}$$ \\(a+b\\) $\\href{https://example.org/}{x}$ $\\badcmd$'
      }
    />,
  );
  assert.ok(data.includes('&lt;img'));
  assert.ok(!data.includes('<img'));
  assert.ok(!data.includes('<a '));
  assert.ok(data.includes('katex'));
  assert.ok(data.includes('<strong>Крок</strong>'));
  assert.ok(data.includes('<code>\\badcmd</code>'));
});

test('a key goes to connect only, conversations are bounded and a logout revokes the handle', async () => {
  const original = globalThis.fetch;
  const sent: { url: string; init: RequestInit }[] = [];
  const key = 'private-test-key';
  const ticket = 'short-lived';
  const signal = new AbortController().signal;
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = String(input);
      sent.push({ url, init });
      if (url.endsWith('/connect'))
        return Response.json({ ticket, models: ['gpt-large', 'gpt-mini'], lifetime: 1800 });
      if (url.endsWith('/ask')) return Response.json({ reply: 'підказка' });
      return new Response(null, { status: 204 });
    };
    const settings = await connect('openai', key, signal, 'student');
    assert.equal(settings.model, 'gpt-mini');
    assert.ok(!JSON.stringify(settings).includes(key));
    assert.ok(!JSON.stringify(settings).includes(ticket));
    assert.throws(() => configure('unlisted', 'simple'));
    configure('gpt-large', 'detail');
    const history = Array.from({ length: 8 }, (_, i) => ({
      question: 'q' + i,
      reply: 'xyz'.repeat(2000),
      withPhoto: true,
    }));
    const question = { question: 'крок', history, mode: 'socratic' as const, context: 'умова' };
    assert.equal(await askTutor(question, signal), 'підказка');
    assert.equal(sent.length, 2);
    assert.deepEqual(JSON.parse(String(sent[0].init.body)), { provider: 'openai', key });
    const msg = JSON.parse(String(sent[1].init.body));
    assert.equal(msg.model, 'gpt-large');
    assert.equal(msg.style, 'detail');
    assert.equal(msg.history.length, 4);
    assert.equal(msg.history[0].question, 'q4');
    assert.equal(msg.history[0].reply.length, 4000);
    assert.equal(msg.history[0].withPhoto, undefined);
    assert.equal(msg.photo, undefined);
    assert.equal(new Headers(sent[1].init.headers).get('x-tutor-session'), ticket);
    assert.ok(!JSON.stringify(sent[1]).includes(key));
    clearAssistantSession();
    assert.equal(getConnection(), null);
    assert.equal(sent[2].init.method, 'DELETE');
    await assert.rejects(askTutor(question, signal));
    assert.equal(sent.length, 3);
  } finally {
    clearAssistantSession();
    globalThis.fetch = original;
  }
});

test('blocked or oversized files do not reach the image decoder', async () => {
  await assert.rejects(
    preparePhoto(new File(['not a photo'], 'notes.svg', { type: 'image/svg+xml' })),
    /10 МБ/,
  );
  await assert.rejects(preparePhoto({ type: 'image/png', size: 11000000 } as File), /10 МБ/);
});

test('saved personal key connects with one click and never exposes a key', async () => {
  const original = globalThis.fetch;
  const signal = new AbortController().signal;
  const sent: { url: string; init: RequestInit }[] = [];
  const ticket = 'ticket-from-server';
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = String(input);
      sent.push({ url, init });
      if (url.endsWith('/availability'))
        return Response.json({ personal: true, saved: ['gemini'] });
      if (url.endsWith('/resume/gemini'))
        return Response.json({
          provider: 'gemini',
          ticket,
          models: ['gemini-2.5-flash'],
          lifetime: 1800,
        });
      if (url.endsWith('/ask')) return Response.json({ reply: 'Крок' });
      return new Response(null, { status: 204 });
    };
    assert.deepEqual(await availability(signal), { personal: true, saved: ['gemini'] });
    const link = await resumeTutor('gemini', signal, 'student');
    assert.equal(new Headers(sent[1].init.headers).get('x-mog-account'), 'student');
    assert.equal(link.provider, 'gemini');
    assert.equal(
      await askTutor(
        { question: 'Що далі?', mode: 'check', history: [], context: 'Формула' },
        signal,
      ),
      'Крок',
    );
    clearAssistantSession();
    assert.equal(getConnection(), null);
    assert.deepEqual(
      sent.map(({ url }) => url),
      [
        '/api/assistant/availability',
        '/api/assistant/resume/gemini',
        '/api/assistant/ask',
        '/api/assistant/session',
      ],
    );
    for (const { init } of sent) {
      assert.equal(init.credentials, 'same-origin');
      assert.equal(init.mode, 'same-origin');
    }
  } finally {
    clearAssistantSession();
    globalThis.fetch = original;
  }
});

test('unsupported assistant responses never enable credential entry', async () => {
  const original = globalThis.fetch;
  try {
    for (const body of [
      { personal: true },
      { personal: true, saved: ['unknown'] },
      { personal: 'yes', saved: [] },
    ]) {
      globalThis.fetch = (async () => Response.json(body)) as typeof fetch;
      await assert.rejects(availability(new AbortController().signal), /Оновіть сторінку/);
    }
  } finally {
    globalThis.fetch = original;
  }
});
