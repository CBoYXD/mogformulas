import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AssistantContent } from './AssistantContent';
import { TutorText } from './TutorText';
import { Guide } from './Guide';
import { CORE_FORMULA_MAP } from '../../data/curatedCatalog';
import { createInitialSrsRecord } from '../../engine/srs';
import {
  COMPANION,
  availability,
  askTutor,
  clearAssistantSession,
  configure,
  connect,
  getConnection,
  pairCompanion,
  preparePhoto,
} from '../../services/tutor';
import {
  inferMode,
  memoryHint,
  recommendations,
  searchGuide,
  tutorContext,
} from '../../engine/assistant/studySupport';

test('tutor has interactive tools without a connection', () => {
  const markup = renderToStaticMarkup(
    <AssistantContent onClose={() => {}} formulaId="m-trig-a9" question="Як запам’ятати?" />,
  );
  for (const text of [
    'Довідка',
    'Перевірка',
    'Чернетка',
    'ШІ-репетитор',
    'Перевірити себе',
    'Аркуш для розв’язання',
    'Зберегти PNG',
    'Гумка',
    'Скасувати',
    'Варіант 1 − 2cos²α',
  ])
    assert.ok(markup.includes(text), text);
  assert.ok(!markup.includes('type="password"'));
  assert.ok(!markup.includes('type="file"'));
});

test('the formula guide covers common confusions and prioritizes personal review', () => {
  const trig = CORE_FORMULA_MAP['m-trig-a9'];
  const ohm = CORE_FORMULA_MAP['p-dc-2'];
  assert.ok(searchGuide('КОСИНУС ПОДВІЙНОГО').includes(trig));
  assert.ok(memoryHint(trig).includes('α = 0'));
  assert.ok(tutorContext(trig, 'мій крок').includes(trig.latex));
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
  const basics = renderToStaticMarkup(
    <AssistantContent onClose={() => {}} formulaId={foundation[0].id} />,
  );
  assert.ok(basics.includes(foundation[0].title));
  const markup = renderToStaticMarkup(
    <Guide mode="plan" connected={false} discuss={() => {}} choose={() => {}} context="" />,
  );
  assert.ok(markup.includes('День 7'));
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
    const settings = await connect('openai', key, signal);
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
    await connect('ollama', key, signal);
    assert.deepEqual(JSON.parse(String(sent[3].init.body)), { provider: 'ollama' });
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

test('shared sites need a deliberate pairing and only the local program receives the code and questions', async () => {
  const original = globalThis.fetch;
  const signal = new AbortController().signal;
  const sent: { url: string; init: RequestInit }[] = [];
  const code = 'mog-' + 'a'.repeat(16);
  const ticket = 'ticket-from-companion';
  let permitNumber = 0;
  let playing = false;
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = String(input);
      sent.push({ url, init });
      if (url.endsWith('/availability')) return Response.json({ personal: false, school: false });
      if (url.endsWith('/permit')) {
        if (playing) return Response.json({ error: 'Під час дуелі' }, { status: 409 });
        return Response.json({ permit: String(++permitNumber).repeat(43) });
      }
      if (url.endsWith('/redeem'))
        return Response.json({
          provider: 'claude',
          ticket,
          models: ['claude-haiku'],
          lifetime: 1800,
        });
      if (url.endsWith('/ask')) return Response.json({ reply: 'Крок' });
      return new Response(null, { status: 204 });
    };
    assert.deepEqual(await availability(signal), { personal: false, school: false });
    await assert.rejects(pairCompanion('not-a-code', signal));
    await assert.rejects(connect('openai', 'not-for-the-site', signal, 'school'));
    assert.equal(sent.length, 1);
    const link = await pairCompanion(code, signal);
    assert.equal(link.transport, 'companion');
    assert.equal(link.provider, 'claude');
    const turn = {
      question: 'Що далі?',
      photo: 'jpeg',
      mode: 'check' as const,
      history: [],
      context: 'Формула',
    };
    assert.equal(await askTutor(turn, signal), 'Крок');
    playing = true;
    await assert.rejects(askTutor(turn, signal), /дуелі/);
    clearAssistantSession();
    const site = sent.filter((entry) => entry.url.startsWith('/api/'));
    assert.deepEqual(
      site.map(({ url }) => url.split('/').pop()),
      ['availability', 'permit', 'permit', 'permit'],
    );
    for (const { init } of site) {
      assert.equal(init.credentials, 'same-origin');
      assert.equal(init.body, '{}');
      assert.ok(!new Headers(init.headers).has('X-Tutor-Session'));
    }
    const local = sent.filter((entry) => entry.url.startsWith(COMPANION + '/api/'));
    assert.equal(local.length, 3);
    for (const { init } of local) {
      assert.equal(init.credentials, 'omit');
      assert.equal(init.mode, 'cors');
      assert.equal(init.redirect, 'error');
    }
    assert.equal(JSON.parse(String(local[0].init.body)).code, code);
    assert.equal(new Headers(local[0].init.headers).get('X-Tutor-Permit'), '1'.repeat(43));
    assert.equal(new Headers(local[1].init.headers).get('X-Tutor-Permit'), '2'.repeat(43));
    assert.equal(new Headers(local[1].init.headers).get('X-Tutor-Session'), ticket);
    assert.equal(JSON.parse(String(local[1].init.body)).photo, 'jpeg');
    assert.equal(local[2].init.method, 'DELETE');
  } finally {
    clearAssistantSession();
    globalThis.fetch = original;
  }
});

test('switching accounts while the site checks permission prevents a localhost request', async () => {
  const original = globalThis.fetch;
  let count = 0;
  try {
    globalThis.fetch = async () => {
      count++;
      clearAssistantSession();
      return Response.json({ permit: 'x'.repeat(43) });
    };
    await assert.rejects(
      pairCompanion('mog-' + 'b'.repeat(16), new AbortController().signal),
      /скасовано/,
    );
    assert.equal(count, 1);
    assert.equal(getConnection(), null);
  } finally {
    globalThis.fetch = original;
  }
});
