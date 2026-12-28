"""Exercise the main application with its real lifespan, sessions and a substituted model provider."""

import asyncio
import base64
import json
from datetime import UTC, datetime, timedelta
from uuid import UUID

import httpx
import pytest

from src.core.config import get_settings
from src.models.ratings import RankedMinute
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
    for var in (
        'MOG_TUTOR_PERSONAL_ORIGIN',
        'MOG_TUTOR_PROVIDER',
        'MOG_TUTOR_API_KEY',
        'MOG_TUTOR_MODEL',
        'MOG_TUTOR_DAILY_LIMIT',
    ):
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv('ENVIRONMENT', 'local')
    monkeypatch.setattr(sessions, '_daily_usage', {})
    get_settings.cache_clear()
    return app


def client(tutor, origin=ORIGIN):
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=tutor),
        base_url=origin + '/api/assistant/',
        headers={'Origin': origin, 'X-Mog-Tutor': '1'},
    )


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
        assert (await tab.post('availability')).json() == {'personal': True, 'server': False}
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
        tab.cookies.set(SESSION_COOKIE, 'another-user')
        assert (await tab.post('ask', json=ask)).status_code == 401
        assert (await tab.delete('session')).status_code == 204
        tab.cookies.clear()
        assert (await tab.post('ask', json=ask)).status_code == 401
        assert tutor.state.tutor_sessions == {}
        assert KEY not in caplog.text


async def test_personal_origin_only(tutor, monkeypatch):
    async with client(tutor) as tab:
        for headers in (
            {'Origin': 'http://localhost:9999'},
            {'X-Mog-Tutor': ''},
            {'Sec-Fetch-Site': 'cross-site'},
        ):
            assert (await tab.post('availability', headers=headers)).json() == {
                'personal': False,
                'server': False,
            }
            assert (
                await tab.post('connect', headers=headers, json={'provider': 'openai', 'key': KEY})
            ).status_code == 403
            assert (await tab.post('connect-server', headers=headers)).status_code == 403
    monkeypatch.setenv('ENVIRONMENT', 'production')
    get_settings.cache_clear()
    async with client(tutor, 'https://personal.test') as tab:
        assert (await tab.post('availability')).json() == {'personal': False, 'server': False}
        monkeypatch.setenv('MOG_TUTOR_PERSONAL_ORIGIN', 'https://other.test')
        assert (await tab.post('availability')).json() == {'personal': False, 'server': False}
        monkeypatch.setenv('MOG_TUTOR_PERSONAL_ORIGIN', 'https://personal.test')
        assert (await tab.post('availability')).json() == {'personal': True, 'server': False}
        monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
        monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
        monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
        assert (await tab.post('availability')).json() == {'personal': True, 'server': True}
    monkeypatch.setenv('MOG_TUTOR_PERSONAL_ORIGIN', ORIGIN)
    async with client(tutor) as tab:
        assert (await tab.post('availability')).json() == {'personal': False, 'server': True}


@pytest.mark.parametrize('code', [302, 400, 401, 429, 500])
async def test_never_echo_upstream_details_or_follow_redirects(tutor, monkeypatch, code):
    requests = []

    async def transport(_, request):
        requests.append(request)
        return httpx.Response(code, json={'error': KEY}, headers={'location': 'https://other.test/'})

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    async with client(tutor) as tab:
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
        ticket = (await tab.post('connect', json={'provider': 'openai', 'key': KEY})).json()['ticket']
        tab.headers['x-tutor-session'] = ticket
        data = {'model': MODEL, 'question': '2 + 2?'}
        first = asyncio.create_task(tab.post('ask', json=data))
        await started.wait()
        assert (await tab.post('ask', json=data)).status_code == 409
        assert (await tab.delete('session')).status_code == 204
        assert (await first).status_code == 401
        assert stopped.is_set()


async def test_server_connect_requires_authentication(tutor, monkeypatch):
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
    async with client(tutor) as tab:
        tab.base_url = ORIGIN
        assert (await tab.post('/api/assistant/availability')).json() == {'personal': True, 'server': True}

        unauthenticated = await tab.post('/api/assistant/connect-server')
        assert unauthenticated.status_code == 401
        assert 'вхід' in unauthenticated.json()['error']
        assert getattr(tutor.state, 'tutor_sessions', {}) == {}

        tab.cookies.set(SESSION_COOKIE, 'invalid-cookie-token')
        assert (await tab.post('/api/assistant/connect-server')).status_code == 401
        tab.cookies.clear()

        await register(tab, 'server_student')
        connected = await tab.post('/api/assistant/connect-server')
        assert connected.status_code == 200
        assert connected.headers['cache-control'] == 'no-store'
        assert connected.json()['models'] == [MODEL]
        assert connected.json()['provider'] == 'openai'
        assert KEY not in connected.text

        monkeypatch.delenv('MOG_TUTOR_API_KEY')
        assert (await tab.post('/api/assistant/connect-server')).status_code == 403


async def test_server_session_enforces_daily_limit_and_does_not_burn_quota_on_provider_error(
    tutor, monkeypatch
):
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
    monkeypatch.setenv('MOG_TUTOR_DAILY_LIMIT', '2')
    calls = stub_openai(monkeypatch, fail_first=1)

    async with client(tutor) as tab:
        tab.base_url = ORIGIN
        await register(tab, 'quota_student')
        connected = await tab.post('/api/assistant/connect-server')
        assert connected.status_code == 200
        tab.headers['x-tutor-session'] = connected.json()['ticket']

        failed = await tab.post('/api/assistant/ask', json={'model': MODEL, 'question': 'Перше питання'})
        assert failed.status_code == 502
        assert len(calls) == 1

        first = await tab.post('/api/assistant/ask', json={'model': MODEL, 'question': 'Перше питання'})
        assert first.status_code == 200 and first.json() == {'reply': REPLY}
        second = await tab.post('/api/assistant/ask', json={'model': MODEL, 'question': 'Друге питання'})
        assert second.status_code == 200 and second.json() == {'reply': REPLY}
        assert len(calls) == 3

        blocked = await tab.post('/api/assistant/ask', json={'model': MODEL, 'question': 'Третє питання'})
        assert blocked.status_code == 409
        assert 'ліміт' in blocked.json()['error']
        assert len(calls) == 3

        assert (await tab.delete('/api/assistant/session')).status_code == 204
        reconnected = await tab.post('/api/assistant/connect-server')
        assert reconnected.status_code == 200
        tab.headers['x-tutor-session'] = reconnected.json()['ticket']
        still_blocked = await tab.post(
            '/api/assistant/ask', json={'model': MODEL, 'question': 'Четверте питання'}
        )
        assert still_blocked.status_code == 409
        assert len(calls) == 3


async def test_personal_byok_session_not_blocked_by_daily_limit(tutor, monkeypatch):
    monkeypatch.setenv('MOG_TUTOR_DAILY_LIMIT', '1')
    calls = stub_openai(monkeypatch)

    async with client(tutor) as tab:
        tab.base_url = ORIGIN
        await register(tab, 'byok_student')
        connected = await tab.post('/api/assistant/connect', json={'provider': 'openai', 'key': KEY})
        assert connected.status_code == 200
        tab.headers['x-tutor-session'] = connected.json()['ticket']

        for idx in range(3):
            response = await tab.post(
                '/api/assistant/ask', json={'model': MODEL, 'question': f'Питання {idx}'}
            )
            assert response.status_code == 200
            assert response.json() == {'reply': REPLY}

        assert len(calls) == 3
        assert sessions._daily_usage == {}


async def test_initial_reply_cache_is_private_to_one_connection(tutor, monkeypatch):
    calls = stub_openai(monkeypatch)
    prompt = {'model': MODEL, 'question': 'Як обчислити косинус подвійного кута?'}
    async with client(tutor) as tab:
        for _ in range(2):
            connected = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
            tab.headers['x-tutor-session'] = connected.json()['ticket']
            for _ in range(2):
                assert (await tab.post('ask', json=prompt)).json() == {'reply': REPLY}
            assert (await tab.delete('session')).status_code == 204
    assert calls == [prompt['question'], prompt['question']]
