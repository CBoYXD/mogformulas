"""One real application lifespan and its authenticated WebSocket clients, on the migrated test database."""

from collections.abc import Callable, Iterator
from typing import Any
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.testclient import TestClient, WebSocketTestSession

from src.core.config import get_settings
from src.main import create_app
from src.services.auth.service import SESSION_COOKIE

ORIGIN = 'http://testserver'
PASSWORD = uuid4().hex


@pytest.fixture(name='client')
def socket_client(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> Iterator[TestClient]:
    monkeypatch.setenv('DATABASE_URL', database_url)
    get_settings.cache_clear()
    try:
        with TestClient(create_app(), base_url=ORIGIN) as test_client:
            yield test_client
    finally:
        get_settings.cache_clear()


def register_session(client: TestClient, callsign: str) -> tuple[str, str]:
    """Return the new UID and session token, leaving the shared cookie jar empty."""
    response = client.post(
        '/api/auth/register',
        json={'username': f'ws{uuid4().hex[:10]}', 'password': PASSWORD, 'callsign': callsign},
    )
    assert response.status_code == 201, response.text
    token = response.cookies[SESSION_COOKIE]
    client.cookies.clear()
    return response.json()['uid'], token


def register(client: TestClient, callsign: str) -> str:
    return register_session(client, callsign)[1]


def open_socket(client: TestClient, token: str | None = None, origin: str | None = ORIGIN) -> Any:
    headers: dict[str, str] = {}
    if origin is not None:
        headers['origin'] = origin
    if token is not None:
        headers['cookie'] = f'{SESSION_COOKIE}={token}'
    return client.websocket_connect('/ws/team', headers=headers)


def hello(ws: WebSocketTestSession) -> None:
    ws.send_json({'type': 'hello'})
    assert ws.receive_json()['type'] == 'welcome'


def read_frame(
    ws: WebSocketTestSession, kind: str, predicate: Callable[[dict[str, Any]], bool] = lambda frame: True
) -> dict[str, Any]:
    """Reads frames until one of `kind` satisfies the predicate. Unrelated frames are skipped."""
    for _ in range(50):
        frame = ws.receive_json()
        if frame.get('type') == kind and predicate(frame):
            return frame
    raise AssertionError(f'no {kind} frame matched')


def read_battle(
    ws: WebSocketTestSession, predicate: Callable[[dict[str, Any]], bool] = lambda battle: True
) -> dict[str, Any]:
    frame = read_frame(ws, 'battle', lambda f: f['battle'] is not None and predicate(f['battle']))
    return frame['battle']
