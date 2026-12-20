"""Exercise the main and local apps with both lifespans. Only external model replies are synthetic."""

import asyncio
import json
from contextlib import contextmanager
from typing import NamedTuple

import httpx
import httpx2
import pytest

from src.api import companion
from src.core.config import get_settings
from src.services.assistant import providers
from src.services.auth.service import SESSION_COOKIE
from tests.integration.team.socket_client import hello, open_socket, read_battle, register
from tests.integration.team.socket_client import socket_client as socket_client

SITE = 'https://study.example.org'
LOCAL = companion.LOCAL
HEADERS = {'Origin': SITE, 'X-Mog-Tutor': '1'}
MODEL = 'gpt-math-test'
SECRET = 'private-testing-credential'
QUESTION = 'Як інтегрувати добуток?'


def local_client(app):
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=LOCAL, headers=HEADERS)


class Accounts(NamedTuple):
    alice: str
    bob: str


@pytest.fixture
def accounts(client):
    return Accounts(register(client, 'Аліса'), register(client, 'Богдан'))


def provider_reply(request):
    if request.url.host == 'api.openai.com':
        assert request.headers['authorization'] == 'Bearer ' + SECRET
        if request.method == 'GET':
            return httpx.Response(200, json={'data': [{'id': MODEL}]})
        assert json.loads(request.content)['input'][-1]['content'] == QUESTION
        part = {'type': 'output_text', 'text': 'Підказка'}
        return httpx.Response(200, json={'output': [{'type': 'message', 'content': [part]}]})
    assert request.url.host == '127.0.0.1' and 'authorization' not in request.headers
    if request.method == 'GET':
        return httpx.Response(200, json={'models': [{'name': 'other'}, {'name': MODEL}]})
    assert json.loads(request.content)['messages'][-1]['content'] == QUESTION
    return httpx.Response(200, json={'message': {'content': 'Підказка'}})


@pytest.fixture
def website(client, monkeypatch):
    for var in ('SCHOOL_ORIGIN', 'SCHOOL_MODEL', 'PERSONAL_ORIGIN', 'OLLAMA_URL'):
        monkeypatch.delenv('MOG_TUTOR_' + var, raising=False)
    monkeypatch.setenv('ENVIRONMENT', 'production')
    get_settings.cache_clear()

    async def transport(_, request):
        if request.url.host != 'study.example.org':
            return provider_reply(request)
        # Forward the companion request intact to the site's TestClient. The exchange must
        # not inherit the browser's cookies or copy its credentials into a permit.
        assert str(request.url) == SITE + '/api/assistant/consume'
        assert request.headers['x-mog-companion'] == '1'
        assert 'cookie' not in request.headers
        assert 'x-tutor-session' not in request.headers
        assert 'authorization' not in request.headers
        assert set(json.loads(request.content)) == {'permit'}
        # Site TestClient uses httpx2, while provider adapters still use httpx.
        forwarded = httpx2.Request(
            request.method, str(request.url), headers=request.headers.raw, content=request.content
        )
        result = await asyncio.to_thread(client.send, forwarded)
        return httpx.Response(result.status_code, headers=result.headers.raw, content=result.content)

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)
    return client


@contextmanager
def browser(website):
    # Keep the cookie jar of this site separate from the companion HTTP client.
    base = website.base_url
    website.base_url = SITE + '/api/assistant/'
    website.headers.update(HEADERS)
    try:
        yield website
    finally:
        website.base_url = base
        website.cookies.clear()
        for key in HEADERS:
            website.headers.pop(key, None)


@pytest.fixture
async def helper(website):
    app = companion.create_companion(SITE)
    async with app.router.lifespan_context(app):
        yield app
    assert not getattr(app.state, 'tutor_sessions', {})


def issue(site):
    result = site.post('permit')
    assert result.status_code == 200
    assert result.headers['cache-control'] == 'no-store'
    return {'X-Tutor-Permit': result.json()['permit']}


async def prepare(local):
    response = await local.post(
        '/pair', headers={'Origin': LOCAL}, json={'provider': 'openai', 'key': SECRET}
    )
    assert response.status_code == 200
    assert SECRET not in response.text
    assert set(response.json()) == {'code'}
    return response.json()


@contextmanager
def duel(website, accounts):
    with open_socket(website, accounts.alice) as a, open_socket(website, accounts.bob) as b:
        for ws in (a, b):
            hello(ws)
            ws.send_json({'type': 'queue_join', 'format': 'duel', 'mode': 'classic'})
        for ws in (a, b):
            read_battle(ws, lambda state: state['status'] == 'waiting')
            ws.send_json({'type': 'set_ready', 'ready': True})
        read_battle(a, lambda state: state['status'] == 'playing')
        yield
        b.send_json({'type': 'leave_room'})
        read_battle(a, lambda state: state['status'] == 'cancelled')


async def test_private_page_and_preflight(helper):
    async with local_client(helper) as local:
        page = await local.get('/')
        assert page.status_code == 200
        assert SITE in page.text
        assert '__NONCE__' not in page.text
        assert "frame-ancestors 'none'" in page.headers['content-security-policy']
        assert page.headers['cache-control'] == 'no-store'
        assert (await local.get('/', headers={'Host': 'other.example.org'})).status_code == 400
        headers = {
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type,x-mog-tutor,x-tutor-session,x-tutor-permit',
            'Access-Control-Request-Private-Network': 'true',
        }
        path = '/api/assistant/ask'
        preflight = await local.options(path, headers=headers)
        assert preflight.status_code == 200
        assert preflight.headers['access-control-allow-origin'] == SITE
        assert preflight.headers['access-control-allow-private-network'] == 'true'
        assert 'access-control-allow-credentials' not in preflight.headers
        denied = await local.options(path, headers={**headers, 'Origin': 'https://other.example.org'})
        assert denied.status_code == 400
        assert 'access-control-allow-origin' not in denied.headers
        for source in (HEADERS, {'Origin': LOCAL, 'Sec-Fetch-Site': 'cross-site'}, {'Origin': 'null'}):
            result = await local.post('/pair', headers=source, json={'provider': 'ollama'})
            assert result.status_code == 403
            assert (await local.post('/revoke', headers=source)).status_code == 403


async def test_one_time_pairing_private_asks_and_revocation(helper, website, accounts):
    with browser(website) as site:
        async with local_client(helper) as local:
            assert site.post('availability').json() == {'personal': False}
            assert site.post('connect', json={'provider': 'ollama'}).status_code == 403
            site.cookies.set(SESSION_COOKIE, accounts.alice)
            code = await prepare(local)
            permit = issue(site)
            wrong = {**permit, 'Origin': 'https://other.example.org'}
            redeem = '/api/assistant/redeem'
            assert (await local.post(redeem, headers=wrong, json=code)).status_code == 403
            assert (await local.post(redeem, json=code)).status_code == 403
            paired = await local.post(redeem, headers=permit, json=code)
            assert paired.status_code == 200
            assert paired.headers['access-control-allow-origin'] == SITE
            assert paired.json()['provider'] == 'openai'
            assert SECRET not in paired.text
            assert code['code'] not in paired.text
            assert (await local.post(redeem, headers=permit, json=code)).status_code == 400
            local.headers['X-Tutor-Session'] = paired.json()['ticket']
            ask = '/api/assistant/ask'
            payload = {'question': QUESTION, 'model': MODEL}
            assert (await local.post(ask, headers=permit, json=payload)).status_code == 400
            next_permit = issue(site)
            with duel(website, accounts):
                assert site.post('permit').status_code == 409
                assert (await local.post(ask, headers=next_permit, json=payload)).status_code == 409
            assert (await local.post(ask, headers=next_permit, json=payload)).status_code == 400
            reply = await local.post(ask, headers=issue(site), json=payload)
            assert reply.json() == {'reply': 'Підказка'}
            assert not website.app.state.tutor_permits
            assert not hasattr(website.app.state, 'tutor_sessions')
            site.cookies.set(SESSION_COOKIE, accounts.bob)
            assert (await local.post(ask, headers=issue(site), json=payload)).status_code == 401
            site.cookies.set(SESSION_COOKIE, 'expired')
            assert site.post('permit').status_code == 401
            pending = await prepare(local)
            assert (await local.post('/revoke', headers={'Origin': LOCAL})).status_code == 200
            assert not helper.state.tutor_sessions
            assert (await local.post(ask, headers=permit, json=payload)).status_code == 401
            assert (await local.post(redeem, headers=permit, json=pending)).status_code == 400


async def test_pairing_code_replaced_and_exchanged_once(helper, website):
    with browser(website) as site:
        async with local_client(helper) as local:
            path = '/api/assistant/redeem'
            first = await prepare(local)
            second = await prepare(local)
            assert first != second
            assert (await local.post(path, headers=issue(site), json=first)).status_code == 400
            a, b = issue(site), issue(site)
            results = await asyncio.gather(
                local.post(path, headers=a, json=second), local.post(path, headers=b, json=second)
            )
            assert sum(r.is_success for r in results) == 1
            ticket = next(r.json()['ticket'] for r in results if r.is_success)
            assert len(helper.state.tutor_sessions) == 1
            response = await local.delete('/api/assistant/session', headers={'X-Tutor-Session': ticket})
            assert response.status_code == 204
            assert not helper.state.tutor_sessions


def test_school_requires_login_ollama_and_matching_account(website, accounts, monkeypatch):
    monkeypatch.setenv('MOG_TUTOR_SCHOOL_ORIGIN', SITE)
    monkeypatch.setenv('MOG_TUTOR_PERSONAL_ORIGIN', SITE)
    monkeypatch.setenv('MOG_TUTOR_SCHOOL_MODEL', MODEL)
    with browser(website) as site:
        assert site.post('availability').json() == {'personal': False, 'school': False}
        config = {'provider': 'ollama'}
        assert site.post('connect', json=config).status_code == 401
        site.cookies.set(SESSION_COOKIE, accounts.alice)
        assert site.post('availability').json() == {'personal': False, 'school': True}
        cloudy = {'provider': 'openai', 'key': SECRET}
        assert site.post('connect', json=cloudy).status_code == 403
        connection = site.post('connect', json=config)
        assert connection.json()['models'] == [MODEL]
        site.headers['X-Tutor-Session'] = connection.json()['ticket']
        payload = {'model': MODEL, 'question': QUESTION}
        assert site.post('ask', json=payload).json() == {'reply': 'Підказка'}
        assert site.post('ask', json={**payload, 'model': 'other'}).status_code == 400
        with duel(website, accounts):
            assert site.post('connect', json=config).status_code == 409
            assert site.post('ask', json=payload).status_code == 409
        for cookie in (accounts.bob, 'expired', ''):
            site.cookies.set(SESSION_COOKIE, cookie)
            assert site.post('ask', json=payload).status_code == 401
        monkeypatch.setenv('MOG_TUTOR_SCHOOL_MODEL', 'not-installed')
        site.cookies.set(SESSION_COOKIE, accounts.alice)
        assert site.post('connect', json=config).status_code == 409


def test_empty_compose_settings_default_to_public_and_local_ollama(website, accounts, monkeypatch):
    for var in (
        'MOG_TUTOR_SCHOOL_ORIGIN',
        'MOG_TUTOR_SCHOOL_MODEL',
        'MOG_TUTOR_PERSONAL_ORIGIN',
        'MOG_TUTOR_OLLAMA_URL',
    ):
        monkeypatch.setenv(var, '')
    with browser(website) as site:
        assert site.post('availability').json() == {'personal': False}
        assert site.post('connect', json={'provider': 'ollama'}).status_code == 403
        assert providers.api_root(providers.Provider.OLLAMA) == 'http://127.0.0.1:11434/api'
        monkeypatch.setenv('MOG_TUTOR_SCHOOL_ORIGIN', SITE)
        site.cookies.set(SESSION_COOKIE, accounts.alice)
        connected = site.post('connect', json={'provider': 'ollama'})
        assert connected.json()['models'] == ['other', MODEL]
        site.headers['X-Tutor-Session'] = connected.json()['ticket']
        site.cookies.set(SESSION_COOKIE, accounts.bob)
        assert site.delete('session').status_code == 401
        site.cookies.set(SESSION_COOKIE, accounts.alice)
        assert site.delete('session').status_code == 204
        assert not website.app.state.tutor_sessions


async def test_revoke_while_provider_checks_the_key_discards_the_code(helper, monkeypatch):
    started = asyncio.Event()
    release = asyncio.Event()

    async def models(_, request):
        started.set()
        await release.wait()
        return provider_reply(request)

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', models)
    async with local_client(helper) as local, asyncio.timeout(3):
        creating = asyncio.create_task(
            local.post('/pair', headers={'Origin': LOCAL}, json={'provider': 'ollama'})
        )
        await started.wait()
        assert (await local.post('/revoke', headers={'Origin': LOCAL})).status_code == 200
        release.set()
        assert (await creating).status_code == 401
