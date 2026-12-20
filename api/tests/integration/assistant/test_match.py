"""A real tutor session crosses the boundary between study and competitive play."""

import json
from collections import OrderedDict

import httpx
import pytest
from starlette.testclient import TestClient

from src.core.config import get_settings
from src.services.assistant import sessions
from src.services.auth.service import SESSION_COOKIE
from tests.integration.team.socket_client import hello, open_socket, read_battle, register
from tests.integration.team.socket_client import socket_client as socket_client

MODEL = 'gpt-test'
KEY = 'stub-secret-for-tests'
REPLY = 'Спочатку квадрат косинуса, потім мінус і квадрат синуса.'


def test_duel_blocks_tutor_connect_and_generation(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv('ENVIRONMENT', 'local')
    monkeypatch.delenv('MOG_TUTOR_PERSONAL_ORIGIN', raising=False)
    monkeypatch.setenv('MOG_TUTOR_PROVIDER', 'openai')
    monkeypatch.setenv('MOG_TUTOR_API_KEY', KEY)
    monkeypatch.setenv('MOG_TUTOR_MODEL', MODEL)
    monkeypatch.delenv('MOG_TUTOR_DAILY_LIMIT', raising=False)
    monkeypatch.setattr(sessions, '_reply_cache', OrderedDict())
    monkeypatch.setattr(sessions, '_daily_usage', {})
    get_settings.cache_clear()

    prompts: list[str] = []

    async def transport(_, request: httpx.Request) -> httpx.Response:
        if request.method == 'GET':
            return httpx.Response(200, json={'data': [{'id': MODEL}]})
        body = json.loads(request.content)
        prompts.append(body['input'][-1]['content'])
        return httpx.Response(
            200, json={'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': REPLY}]}]}
        )

    monkeypatch.setattr(httpx.AsyncHTTPTransport, 'handle_async_request', transport)

    first, second = register(client, 'Софія'), register(client, 'Олег')
    origin = 'http://127.0.0.1'
    prefix = origin + '/api/assistant/'
    headers = {'origin': origin, 'x-mog-tutor': '1', 'cookie': f'{SESSION_COOKIE}={first}'}
    ask = {'model': MODEL, 'mode': 'memory', 'question': 'Порадь мнемоніки для косинуса.'}

    connection = client.post(prefix + 'connect', headers=headers, json={'provider': 'openai', 'key': KEY})
    assert connection.status_code == 200 and connection.json()['models'] == [MODEL]
    headers['x-tutor-session'] = connection.json()['ticket']

    with open_socket(client, first) as a, open_socket(client, second) as b:
        for ws in (a, b):
            hello(ws)
            ws.send_json({'type': 'queue_join', 'format': 'duel', 'mode': 'classic'})
        for ws in (a, b):
            read_battle(ws, lambda match: match['status'] == 'waiting')
            ws.send_json({'type': 'set_ready', 'ready': True})
        read_battle(a, lambda match: match['status'] == 'playing')

        denied = client.post(prefix + 'ask', headers=headers, json=ask)
        assert denied.status_code == 409 and 'дуелі' in denied.text
        denied_connect = client.post(
            prefix + 'connect', headers=headers, json={'provider': 'openai', 'key': KEY}
        )
        assert denied_connect.status_code == 409 and 'дуелі' in denied_connect.text
        denied_server = client.post(prefix + 'connect-server', headers=headers)
        assert denied_server.status_code == 409 and 'дуелі' in denied_server.text
        assert prompts == []

        b.send_json({'type': 'leave_room'})
        read_battle(a, lambda match: match['status'] == 'cancelled')

        reply = client.post(prefix + 'ask', headers=headers, json=ask)
        assert reply.status_code == 200 and reply.json() == {'reply': REPLY}
        assert prompts == [ask['question']]
        assert client.delete(prefix + 'session', headers=headers).status_code == 204
        assert client.post(prefix + 'ask', headers=headers, json=ask).status_code == 401
        assert prompts == [ask['question']]
