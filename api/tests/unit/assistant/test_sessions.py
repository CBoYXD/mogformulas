"""Unit tests for assistant server auth, server vs BYOK quota, and upstream failure handling."""

import json
from dataclasses import dataclass

import httpx
import pytest
from fastapi import FastAPI

from src.api.assistant import router as assistant_router
from src.api.errors import register_exception_handlers
from src.core.config import get_settings
from src.services.assistant import service, sessions
from src.services.auth.service import SESSION_COOKIE

ORIGIN = 'http://localhost:3000'
MODEL = 'gpt-test'
KEY = 'stub-secret-for-tests'
REPLY = 'Пояснення кроку.'


@dataclass(frozen=True)
class FakeAccount:
    user_id: str


class FakeHub:
    def __init__(self, tokens: dict[str, str]) -> None:
        self._tokens = tokens

    async def account(self, token: str) -> FakeAccount | None:
        uid = self._tokens.get(token)
        return FakeAccount(uid) if uid else None

    def is_playing(self, uid: str) -> bool:
        return False


@pytest.fixture
def assistant_app(monkeypatch: pytest.MonkeyPatch) -> FastAPI:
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

    async def no_battle(*_args, **_kwargs) -> None:
        return None

    monkeypatch.setattr(service, 'check_battle', no_battle)

    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(assistant_router, prefix='/api')
    app.state.hub = FakeHub({'valid-token': '00000000-0000-0000-0000-000000000001'})
    app.state.sessionmaker = None
    return app


def make_tab(app: FastAPI) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url=ORIGIN + '/api/assistant/',
        headers={'Origin': ORIGIN, 'X-Mog-Tutor': '1'},
    )


def stub_openai(
    monkeypatch: pytest.MonkeyPatch,
    *,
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
            return httpx.Response(500, json={'error': 'boom'})
        return httpx.Response(
            200, json={'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': REPLY}]}]}
        )

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    return calls


async def test_hosted_setup_checks_credentials_and_normalizes_gemini_model_names(
    assistant_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'gemini')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', 'short')
    monkeypatch.setenv('MOG_TUTOR_MODEL', 'models/gemini-test')
    async with make_tab(assistant_app) as tab:
        tab.cookies.set(SESSION_COOKIE, 'valid-token')
        assert (await tab.post('availability')).json() == {'personal': True, 'server': False}
        assert (await tab.post('connect-server')).status_code == 403
        monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
        connected = await tab.post('connect-server')
        assert connected.status_code == 200
        assert connected.json()['models'] == ['gemini-test']
        monkeypatch.setenv('MOG_TUTOR_MODEL', 'models/')
        assert (await tab.post('availability')).json()['server'] is False


async def test_connect_server_requires_authenticated_user(
    assistant_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)

    async with make_tab(assistant_app) as tab:
        assert (await tab.post('availability')).json() == {'personal': True, 'server': True}

        anon = await tab.post('connect-server')
        assert anon.status_code == 401
        assert 'вхід' in anon.json()['error']
        assert getattr(assistant_app.state, 'tutor_sessions', {}) == {}

        tab.cookies.set(SESSION_COOKIE, 'expired-token')
        assert (await tab.post('connect-server')).status_code == 401

        tab.cookies.set(SESSION_COOKIE, 'valid-token')
        ok = await tab.post('connect-server')
        assert ok.status_code == 200
        ticket = ok.json()['ticket']
        assert assistant_app.state.tutor_sessions[ticket].is_server is True
        assert (await tab.delete('session', headers={'x-tutor-session': ticket})).status_code == 204


async def test_server_quota_enforced_only_after_success(
    assistant_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
    monkeypatch.setenv('MOG_TUTOR_DAILY_LIMIT', '2')
    calls = stub_openai(monkeypatch, fail_first=1)

    async with make_tab(assistant_app) as tab:
        tab.cookies.set(SESSION_COOKIE, 'valid-token')
        ticket = (await tab.post('connect-server')).json()['ticket']
        tab.headers['x-tutor-session'] = ticket

        # Upstream error returns 502 and must not consume daily quota.
        err = await tab.post('ask', json={'model': MODEL, 'question': 'Q1'})
        assert err.status_code == 502
        assert len(calls) == 1
        assert sessions._daily_usage == {}

        # Next two distinct questions succeed and exhaust quota (2/2).
        assert (await tab.post('ask', json={'model': MODEL, 'question': 'Q1'})).status_code == 200
        assert (await tab.post('ask', json={'model': MODEL, 'question': 'Q2'})).status_code == 200
        assert len(calls) == 3

        # Third distinct question is rejected before invoking provider.
        limited = await tab.post('ask', json={'model': MODEL, 'question': 'Q3'})
        assert limited.status_code == 409
        assert 'ліміт' in limited.json()['error']
        assert len(calls) == 3

        # Cached reply still returns without invoking provider.
        cached = await tab.post('ask', json={'model': MODEL, 'question': 'Q1'})
        assert cached.status_code == 200
        assert cached.json() == {'reply': REPLY}
        assert len(calls) == 3

        assert (await tab.delete('session')).status_code == 204


async def test_byok_session_ignores_daily_limit(
    assistant_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('MOG_TUTOR_DAILY_LIMIT', '1')
    calls = stub_openai(monkeypatch)

    async with make_tab(assistant_app) as tab:
        tab.cookies.set(SESSION_COOKIE, 'valid-token')
        connected = await tab.post('connect', json={'provider': 'openai', 'key': KEY})
        assert connected.status_code == 200
        ticket = connected.json()['ticket']
        assert assistant_app.state.tutor_sessions[ticket].is_server is False
        tab.headers['x-tutor-session'] = ticket

        for idx in range(3):
            res = await tab.post('ask', json={'model': MODEL, 'question': f'BYOK {idx}'})
            assert res.status_code == 200
            assert res.json() == {'reply': REPLY}

        assert len(calls) == 3
        assert sessions._daily_usage == {}
        assert (await tab.delete('session')).status_code == 204


async def test_current_session_respects_server_vs_personal_availability(
    assistant_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
    stub_openai(monkeypatch)

    async with make_tab(assistant_app) as tab:
        tab.cookies.set(SESSION_COOKIE, 'valid-token')
        server_ticket = (await tab.post('connect-server')).json()['ticket']
        personal_ticket = (await tab.post('connect', json={'provider': 'openai', 'key': KEY})).json()[
            'ticket'
        ]

        # Disabling server config blocks server session even though personal mode is still enabled.
        monkeypatch.delenv('MOG_TUTOR_API_KEY')
        assert (
            await tab.post(
                'ask',
                headers={'x-tutor-session': server_ticket},
                json={'model': MODEL, 'question': 'After server disabled'},
            )
        ).status_code == 403
        assert (
            await tab.post(
                'ask',
                headers={'x-tutor-session': personal_ticket},
                json={'model': MODEL, 'question': 'Personal still works'},
            )
        ).status_code == 200

        assert (await tab.delete('session', headers={'x-tutor-session': server_ticket})).status_code == 204
        assert (await tab.delete('session', headers={'x-tutor-session': personal_ticket})).status_code == 204
