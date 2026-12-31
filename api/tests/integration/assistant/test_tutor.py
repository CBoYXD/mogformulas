"""Exercise the main application with its real lifespan, sessions and a substituted model provider."""

import asyncio
import base64
import json
from datetime import UTC, datetime, timedelta
from uuid import UUID

import httpx
import pytest
from cryptography.fernet import Fernet

from src.core.config import get_settings
from src.models.ratings import RankedMinute
from src.models.users import TutorKey
from src.schemas.assistant import Connect, Provider
from src.services.assistant import sessions
from src.services.auth.service import SESSION_COOKIE
from src.services.ratings import minute
from tests.helpers import register

ORIGIN = 'http://localhost:3000'
MODEL = 'gpt-test'
KEY = 'stub-secret-for-tests'
REPLY = 'Спочатку квадрат косинуса, потім мінус і квадрат синуса.'
PHOTO = base64.b64encode(b'\xff\xd8\xffabc\xff\xd9').decode()
PROVIDERS = {
    'openrouter': (
        'openrouter/free',
        {'data': {'limit': None}},
        {'choices': [{'message': {'content': 'ok'}}]},
        'https://openrouter.ai/api/v1/chat/completions',
    ),
    'openai': (
        'gpt-test',
        {'data': [{'id': 'embedding'}, {'id': 'gpt-test'}, {'id': 'gpt-image-x'}]},
        {'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': 'ok'}]}]},
        'https://api.openai.com/v1/responses',
    ),
    'gemini': (
        'gemini-test',
        {
            'models': [
                {'name': 'models/gemini-test', 'supportedGenerationMethods': ['generateContent']},
                {'name': 'models/../other', 'supportedGenerationMethods': ['generateContent']},
                {'name': 'models/embed', 'supportedGenerationMethods': ['embedContent']},
            ]
        },
        {'candidates': [{'content': {'parts': [{'thought': True, 'text': 'not visible'}, {'text': 'ok'}]}}]},
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent',
    ),
    'claude': (
        'claude-test',
        {'data': [{'id': 'claude-test'}]},
        {'content': [{'type': 'thinking', 'text': 'hidden'}, {'type': 'text', 'text': 'ok'}]},
        'https://api.anthropic.com/v1/messages',
    ),
}


@pytest.fixture
def tutor(app, monkeypatch):
    monkeypatch.setenv('MOG_TUTOR_ENCRYPTION_KEY', Fernet.generate_key().decode())
    monkeypatch.setenv('ENVIRONMENT', 'local')
    get_settings.cache_clear()
    return app


def client(tutor, origin=ORIGIN):
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=tutor),
        base_url=origin + '/api/assistant/',
        headers={'Origin': origin, 'X-Mog-Tutor': '1'},
    )


async def login(tab, name='student'):
    base = tab.base_url
    tab.base_url = ORIGIN
    player = await register(tab, name)
    tab.base_url = base
    return player


def stub_openai(
    monkeypatch: pytest.MonkeyPatch,
    *,
    reply: str = REPLY,
    fail_first: int = 0,
) -> list[str]:
    calls: list[str] = []
    remaining_failures = fail_first

    async def transport(_, request: httpx.Request) -> httpx.Response:
        nonlocal remaining_failures
        if request.method == 'GET':
            return httpx.Response(200, json={'data': [{'id': MODEL}]})
        body = json.loads(request.content)
        calls.append(body['input'][-1]['content'])
        if remaining_failures > 0:
            remaining_failures -= 1
            return httpx.Response(500, json={'error': 'upstream error'})
        return httpx.Response(
            200, json={'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': reply}]}]}
        )

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    return calls


@pytest.mark.parametrize('provider', PROVIDERS)
async def test_connect_ask_forget(tutor, provider, monkeypatch, caplog):
    model, listing, reply, expected_url = PROVIDERS[provider]
    sent = []

    async def transport(_, request):
        sent.append(request)
        return httpx.Response(200, json=listing if request.method == 'GET' else reply)

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    async with client(tutor) as tab:
        await login(tab)
        assert (await tab.post('availability')).json() == {'personal': True, 'saved': []}
        connected = await tab.post('connect', json={'provider': provider, 'key': KEY})
        assert connected.status_code == 200
        assert connected.headers['cache-control'] == 'no-store'
        assert connected.json()['models'] == [model]
        assert connected.json()['provider'] == provider
        assert KEY not in connected.text
        assert sent[0].method == 'GET'
        tab.headers['x-tutor-session'] = connected.json()['ticket']
        ask = {
            'model': model,
            'mode': 'socratic',
            'style': 'detail',
            'photo': PHOTO,
            'context': 'Тангенс',
            'question': 'Поясни',
            'history': [{'question': 'sin?', 'reply': 'cos!'}],
        }
        assert (await tab.post('ask', json={**ask, 'model': 'other'})).status_code == 400
        assert (await tab.post('ask', json={**ask, 'photo': 'https://example.org/'})).status_code == 400
        assert (await tab.post('ask', json={**ask, 'mode': 'debug'})).status_code == 400
        response = await tab.post('ask', json=ask)
        assert response.json() == {'reply': 'ok'}
        assert response.headers['cache-control'] == 'no-store'
        assert len(sent) == 2
        assert str(sent[1].url) == expected_url
        body = json.loads(sent[1].content)
        raw = json.dumps(body, ensure_ascii=False)
        assert all(s in raw for s in ('Тангенс', 'Поясни', 'sin?', 'cos!', PHOTO, 'навідне питання'))
        assert KEY not in raw
        for request in sent:
            assert KEY not in str(request.url)
            if provider == 'claude':
                assert request.headers['x-api-key'] == KEY
                assert request.headers['anthropic-version']
            if provider == 'gemini':
                assert request.headers['x-goog-api-key'] == KEY
                assert body['contents'][1]['role'] == 'model'
            if provider == 'openai':
                assert request.headers['authorization'] == 'Bearer ' + KEY
                assert body['store'] is False
        cookies = httpx.Cookies(tab.cookies)
        tab.cookies.clear()
        tab.cookies.set(SESSION_COOKIE, 'another-user')
        assert (await tab.post('ask', json=ask)).status_code == 401
        assert (await tab.delete('session')).status_code == 401
        tab.cookies = cookies
        assert (await tab.delete('session')).status_code == 204
        assert (await tab.post('ask', json=ask)).status_code == 401
        assert tutor.state.tutor_sessions == {}
        assert KEY not in caplog.text


async def test_personal_origin_only(tutor, monkeypatch):
    async with client(tutor) as tab:
        await login(tab)
        for headers in (
            {'Origin': 'http://localhost:9999'},
            {'X-Mog-Tutor': ''},
            {'Sec-Fetch-Site': 'cross-site'},
        ):
            assert (await tab.post('availability', headers=headers)).status_code == 403
            assert (
                await tab.post('connect', headers=headers, json={'provider': 'openai', 'key': KEY})
            ).status_code == 403
            assert (await tab.delete('keys/openai', headers=headers)).status_code == 403
    monkeypatch.setenv('ENVIRONMENT', 'production')
    monkeypatch.setenv('ALLOWED_ORIGINS', 'https://personal.test')
    get_settings.cache_clear()
    async with client(tutor, 'https://other.test') as tab:
        assert (await tab.post('availability')).status_code == 403
    async with client(tutor, 'https://personal.test') as tab:
        assert (await tab.post('availability')).json() == {'personal': True, 'saved': []}


@pytest.mark.parametrize('code', [302, 400, 401, 429, 500])
async def test_never_echo_upstream_details_or_follow_redirects(tutor, monkeypatch, code):
    requests = []

    async def transport(_, request):
        requests.append(request)
        return httpx.Response(code, json={'error': KEY}, headers={'location': 'https://other.test/'})

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    async with client(tutor) as tab:
        await login(tab)
        response = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
        assert response.status_code == 502
        assert KEY not in response.text
        assert len(requests) == 1
        for invalid in (
            {'provider': 'openai', 'key': KEY + '\nx'},
            {'provider': 'openai', 'key': 'short'},
            {'provider': 'openai'},
            {'provider': 'unknown', 'key': KEY},
            {'provider': 'claude', 'key': KEY, 'server': 'https://other.test/'},
        ):
            invalid_response = await tab.post('connect', json=invalid)
            assert invalid_response.status_code == 400
            assert KEY not in invalid_response.text
        assert len(requests) == 1
        assert KEY not in repr(Connect(provider=Provider.OPENAI, key=KEY))


async def test_session_expiry_revokes_the_ticket_before_generation(tutor, monkeypatch):
    # The live duel guard also runs with two authenticated sockets in test_match.
    monkeypatch.setattr(sessions, 'LIFETIME_SECONDS', 0)
    prompts = stub_openai(monkeypatch)
    async with client(tutor) as tab:
        await login(tab)
        connection = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
        tab.headers['x-tutor-session'] = connection.json()['ticket']
        expired = asyncio.Event()
        asyncio.get_running_loop().call_later(0.001, expired.set)
        await asyncio.wait_for(expired.wait(), 1)
        assert not tutor.state.tutor_sessions
        ask = {'question': 'Порадь мнемоніки', 'model': MODEL}
        assert (await tab.post('ask', json=ask)).status_code == 401
        assert prompts == []


async def test_ranked_minute_guard_checks_kyiv_day_and_completion(tutor, monkeypatch, sessionmaker):
    now = datetime(2026, 12, 21, 22, 30, tzinfo=UTC)
    monkeypatch.setattr(minute, 'clock', lambda: now)
    calls = stub_openai(monkeypatch)
    async with client(tutor) as tab:
        tab.base_url = ORIGIN
        player = await register(tab, 'rival')
        connected = await tab.post('/api/assistant/connect', json={'provider': 'openai', 'key': KEY})
        tab.headers['x-tutor-session'] = connected.json()['ticket']
        ask1 = {'question': 'Порадь мнемоніки', 'model': MODEL}
        ask2 = {'question': 'Поясни похідну', 'model': MODEL}
        path = '/api/assistant/ask'
        root = '/api/ratings/minute'
        started = (await tab.post(root + '/start')).json()
        assert started['day'] == '2026-12-22'
        now += timedelta(seconds=59)
        blocked = await tab.post(path, json=ask1)
        assert blocked.status_code == 409 and 'хвилини' in blocked.json()['error']
        assert calls == []
        now += timedelta(seconds=1)
        assert (await tab.post(path, json=ask1)).json() == {'reply': REPLY}

        # The next Kyiv day has a fresh contest. Finish all questions before time runs out.
        now += timedelta(days=1)
        attempt = (await tab.post(root + '/start')).json()
        assert attempt['day'] == '2026-12-23'
        assert (await tab.post(path, json=ask2)).status_code == 409
        for index in range(minute.LIMIT):
            answer = {'day': attempt['day'], 'index': index, 'choice': 0}
            saved = await tab.post(root + '/answer', json=answer)
            assert saved.json()['answered'] == index + 1
        readback = (await tab.get(root)).json()
        assert readback['remainingMs'] == 0 and len(readback['reviews']) == minute.LIMIT
        async with sessionmaker() as db:
            row = await db.get(RankedMinute, (now.astimezone(minute.KYIV).date(), UUID(player['uid'])))
            assert row and len(row.choices) == minute.LIMIT and row.started_at == now
        assert (await tab.post(path, json=ask2)).json() == {'reply': REPLY}
        assert calls == [ask1['question'], ask2['question']]


async def test_only_one_request_and_disconnect_stops_pending_work(tutor, monkeypatch):
    started = asyncio.Event()
    stopped = asyncio.Event()

    async def paused(_, request):
        if request.method == 'GET':
            return httpx.Response(200, json={'data': [{'id': MODEL}]})
        started.set()
        try:
            await asyncio.Event().wait()
        finally:
            stopped.set()

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', paused)
    async with client(tutor) as tab, asyncio.timeout(3):
        await login(tab)
        ticket = (await tab.post('connect', json={'provider': 'openai', 'key': KEY})).json()['ticket']
        tab.headers['x-tutor-session'] = ticket
        data = {'model': MODEL, 'question': '2 + 2?'}
        first = asyncio.create_task(tab.post('ask', json=data))
        await started.wait()
        assert (await tab.post('ask', json=data)).status_code == 409
        assert (await tab.delete('session')).status_code == 204
        assert (await first).status_code == 401
        assert stopped.is_set()


async def test_initial_reply_cache_is_private_to_one_connection(tutor, monkeypatch):
    calls = stub_openai(monkeypatch)
    prompt = {'model': MODEL, 'question': 'Як обчислити косинус подвійного кута?'}
    async with client(tutor) as tab:
        await login(tab)
        for _ in range(2):
            connected = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
            tab.headers['x-tutor-session'] = connected.json()['ticket']
            for _ in range(2):
                assert (await tab.post('ask', json=prompt)).json() == {'reply': REPLY}
            assert (await tab.delete('session')).status_code == 204
    assert calls == [prompt['question'], prompt['question']]


async def test_account_keys_survive_restart_and_are_isolated(tutor, monkeypatch, sessionmaker):
    calls = stub_openai(monkeypatch)
    data = {'provider': 'openai', 'key': KEY}
    async with client(tutor) as tab, client(tutor) as other:
        assert (await tab.post('connect', json=data)).status_code == 401
        assert (await tab.post('resume/openai')).status_code == 401
        assert (await tab.delete('keys/openai')).status_code == 401
        player = await login(tab)
        await login(other, 'other')
        assert (await tab.post('connect', json=data)).status_code == 200
        async with sessionmaker() as db:
            row = await db.get(TutorKey, (UUID(player['uid']), 'openai'))
            assert KEY.encode() not in row.ciphertext
        sessions.clear(tutor.state.tutor_sessions)
        assert (await other.post('availability')).json()['saved'] == []
        assert (await other.post('resume/openai')).status_code == 401
        assert (await other.delete('keys/openai')).status_code == 204
        assert (
            await other.post('connect', json=data, headers={'x-mog-account': player['uid']})
        ).status_code == 401
        assert (await tab.post('availability')).json() == {'personal': True, 'saved': ['openai']}
        resumed = await tab.post('resume/openai')
        assert KEY not in resumed.text
        tab.headers['x-tutor-session'] = resumed.json()['ticket']
        prompt = {'model': MODEL, 'question': 'Поясни'}
        assert (await tab.post('ask', json=prompt)).status_code == 200
        replaced = await tab.post('connect', json={**data, 'key': 'new-secret-value'})
        assert (await tab.post('ask', json=prompt)).status_code == 401
        tab.headers['x-tutor-session'] = replaced.json()['ticket']
        assert (await tab.delete('keys/openai')).status_code == 204
        assert (await tab.post('ask', json=prompt)).status_code == 401
        assert (await tab.post('availability')).json()['saved'] == []
        assert (await tab.post('resume/openai')).status_code == 401
        assert calls == ['Поясни']


async def test_no_plaintext_fallback_and_failed_replacement(tutor, monkeypatch):
    data = {'provider': 'openai', 'key': KEY}
    seen = []

    async def transport(_, request):
        seen.append(request.headers['authorization'])
        return httpx.Response(200 if seen[-1] == 'Bearer ' + KEY else 401, json={'data': [{'id': MODEL}]})

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    async with client(tutor) as tab:
        await login(tab)
        assert (await tab.post('connect', json=data)).status_code == 200
        assert (await tab.post('connect', json={**data, 'key': 'invalid-key'})).status_code == 502
        assert (await tab.post('resume/openai')).status_code == 200
        monkeypatch.setenv('MOG_TUTOR_ENCRYPTION_KEY', Fernet.generate_key().decode())
        assert (await tab.post('resume/openai')).status_code == 409
        monkeypatch.delenv('MOG_TUTOR_ENCRYPTION_KEY')
        assert (await tab.post('connect', json=data)).status_code == 403
        assert (await tab.post('availability')).json() == {'personal': False, 'saved': ['openai']}
        assert (await tab.delete('keys/openai')).status_code == 204
        assert seen == ['Bearer ' + KEY, 'Bearer invalid-key', 'Bearer ' + KEY]


async def test_full_chat_capacity_does_not_persist_an_unaccepted_key(tutor, monkeypatch):
    stub_openai(monkeypatch)
    monkeypatch.setattr(sessions, 'MAX_SESSIONS', 1)
    payload = {'provider': 'openai', 'key': KEY}
    async with client(tutor) as first, client(tutor) as second:
        await login(first)
        await login(second, 'studenttwo')
        original = await first.post('connect', json=payload)
        assert original.status_code == 200
        assert (await second.post('connect', json=payload)).status_code == 409
        assert (await second.post('availability')).json()['saved'] == []
        # A replacement releases this learner's old slot; other users cannot consume it in between.
        updated = await first.post('connect', json={**payload, 'key': KEY + '-new'})
        assert updated.status_code == 200
        assert original.json()['ticket'] not in tutor.state.tutor_sessions
        assert len(tutor.state.tutor_sessions) == 1


async def test_removing_a_key_while_resuming_cannot_reopen_a_chat(tutor, monkeypatch):
    started = asyncio.Event()
    release = asyncio.Event()
    calls = 0

    async def delay_second_check(_, request):
        nonlocal calls
        assert request.method == 'GET'
        calls += 1
        if calls == 2:
            started.set()
            await release.wait()
        return httpx.Response(200, json={'data': [{'id': MODEL}]})

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', delay_second_check)
    async with client(tutor) as tab, asyncio.timeout(5):
        await login(tab)
        assert (await tab.post('connect', json={'provider': 'openai', 'key': KEY})).status_code == 200
        resuming = asyncio.create_task(tab.post('resume/openai'))
        await started.wait()
        assert (await tab.delete('keys/openai')).status_code == 204
        release.set()
        assert (await resuming).status_code == 401
        assert not tutor.state.tutor_sessions


async def test_cached_reply_requires_a_current_key_in_postgres(tutor, monkeypatch, sessionmaker):
    calls = stub_openai(monkeypatch)
    question = {'model': MODEL, 'question': 'Який знак у cos 150°?'}
    async with client(tutor) as tab:
        player = await login(tab)
        chat = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
        tab.headers['x-tutor-session'] = chat.json()['ticket']
        assert (await tab.post('ask', json=question)).status_code == 200
        assert (await tab.post('ask', json=question)).status_code == 200
        # Simulate deletion in another API process, leaving the local ticket and cache intact.
        async with sessionmaker() as db:
            row = await db.get(TutorKey, (UUID(player['uid']), 'openai'))
            await db.delete(row)
            await db.commit()
        assert chat.json()['ticket'] in tutor.state.tutor_sessions
        assert (await tab.post('ask', json=question)).status_code == 401
        assert calls == [question['question']]
