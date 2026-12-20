"""A clock controls only the battle alarms. Auth, WebSocket dispatch and settlement run unmodified."""

import asyncio
from dataclasses import dataclass
from typing import Any
from uuid import uuid4

import psycopg
import pytest
from sqlalchemy.engine import make_url
from starlette.testclient import TestClient, WebSocketTestSession

from src.services.auth.service import SESSION_COOKIE
from src.services.team import timers
from src.services.team.study_questions import FORMULAS
from tests.integration.team.socket_client import read_battle

ROOT = '/api/competition'
QUESTIONS = {card.stem: card for card in FORMULAS}


class Clock:
    def __init__(self, client: TestClient) -> None:
        self.client = client
        self.now = 50_000
        self.changed = asyncio.Event()

    async def sleep_until(self, deadline: int) -> None:
        while self.now < deadline:
            await self.changed.wait()

    def _tick(self, milliseconds: int) -> None:
        self.now += milliseconds
        wake, self.changed = self.changed, asyncio.Event()
        wake.set()

    def step(self, milliseconds: int) -> None:
        assert self.client.portal
        self.client.portal.call(self._tick, milliseconds)


@pytest.fixture(name='clock')
def battle_clock(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> Clock:
    clock = Clock(client)
    monkeypatch.setattr(timers, 'now_ms', lambda: clock.now)
    monkeypatch.setattr(timers, '_sleep_until', clock.sleep_until)
    return clock


@dataclass(frozen=True)
class Player:
    uid: str
    token: str
    username: str
    http: TestClient

    def call(
        self, method: str, path: str, payload: dict[str, object] | None = None, status: int = 204
    ) -> Any:
        response = self.http.request(
            method, ROOT + path, json=payload, headers={'Cookie': f'{SESSION_COOKIE}={self.token}'}
        )
        assert response.status_code == status, response.text
        if status == 204:
            assert not response.content
            return None
        return response.json()

    def get(self, path: str) -> dict[str, Any]:
        return self.call('GET', path, status=200)


def player(client: TestClient, username: str) -> Player:
    response = client.post(
        '/api/auth/register',
        json={'username': username, 'password': uuid4().hex, 'callsign': username.title()},
    )
    assert response.status_code == 201, response.text
    client.cookies.clear()
    return Player(response.json()['uid'], response.cookies[SESSION_COOKIE], username, client)


def friends(client: TestClient) -> tuple[Player, Player]:
    a, b = player(client, 'alice'), player(client, 'bob')
    a.call('POST', '/friends', {'username': b.username})
    b.call('POST', f'/friends/{a.uid}/accept')
    return a, b


def query(database_url: str, statement: str) -> list[tuple[Any, ...]]:
    url = make_url(database_url).set(drivername='postgresql').render_as_string(hide_password=False)
    with psycopg.connect(url) as db:
        return db.execute(statement).fetchall()


def create(ws: WebSocketTestSession, **kwargs: Any) -> dict[str, Any]:
    ws.send_json({'type': 'create_room', 'format': 'duel', 'mode': 'classic', **kwargs})
    return read_battle(ws, lambda state: state['status'] == 'waiting')


def start(a: WebSocketTestSession, b: WebSocketTestSession, code: str) -> dict[str, Any]:
    b.send_json({'type': 'join_room', 'roomCode': code})
    read_battle(b)
    a.send_json({'type': 'set_ready', 'ready': True})
    b.send_json({'type': 'set_ready', 'ready': True})
    first = read_battle(a, lambda state: state['status'] == 'playing')
    second = read_battle(b, lambda state: state['status'] == 'playing')
    assert second['round'] == first['round']
    return first


def submit(ws: WebSocketTestSession, prompt: dict[str, Any], *, correct: bool) -> dict[str, Any]:
    key = QUESTIONS[prompt['stem']]
    expected = f'${key.options[0]}$'
    pick = next(choice['id'] for choice in prompt['choices'] if (choice['label'] == expected) == correct)
    message = {'type': 'submit_answer', 'roundId': prompt['id'], 'choiceId': pick}
    ws.send_json(message)
    return message
