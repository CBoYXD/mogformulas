"""A real tutor session crosses the boundary between study and competitive play."""

import pytest
from starlette.testclient import TestClient

from src.services.auth.service import SESSION_COOKIE
from tests.integration.team.socket_client import hello, open_socket, read_battle, register
from tests.integration.team.socket_client import socket_client as socket_client
from tests.ollama import MODEL, REPLY, ollama


def test_duel_blocks_generation_and_one_time_permits(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    first, second = register(client, 'Софія'), register(client, 'Олег')
    origin = 'http://127.0.0.1'
    prefix = origin + '/api/assistant/'
    headers = {'origin': origin, 'x-mog-tutor': '1', 'cookie': f'{SESSION_COOKIE}={first}'}
    helper = {'x-mog-companion': '1'}
    ask = {'model': MODEL, 'mode': 'memory', 'question': 'Порадь мнемоніки для косинуса.'}
    with ollama() as (url, prompts):
        monkeypatch.setenv('MOG_TUTOR_OLLAMA_URL', url)
        connection = client.post(prefix + 'connect', headers=headers, json={'provider': 'ollama'})
        assert connection.status_code == 200 and connection.json()['models'] == [MODEL]
        headers['x-tutor-session'] = connection.json()['ticket']
        permit = client.post(prefix + 'permit', headers=headers)
        assert permit.status_code == 200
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
            assert client.post(prefix + 'permit', headers=headers).status_code == 409
            consume = prefix + 'consume'
            assert client.post(consume, headers=helper, json=permit.json()).status_code == 409
            assert prompts == []
            b.send_json({'type': 'leave_room'})
            read_battle(a, lambda match: match['status'] == 'cancelled')
            assert client.post(consume, headers=helper, json=permit.json()).status_code == 401
            reply = client.post(prefix + 'ask', headers=headers, json=ask)
            assert reply.status_code == 200 and reply.json() == {'reply': REPLY}
            assert prompts == [ask['question']]
            assert client.delete(prefix + 'session', headers=headers).status_code == 204
            assert client.post(prefix + 'ask', headers=headers, json=ask).status_code == 401
            assert prompts == [ask['question']]
