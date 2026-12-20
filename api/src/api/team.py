"""Battle WebSocket endpoint: origin check, session verification per command, and dispatch to the hub.

Identity comes only from the signed-in session cookie. A command is accepted only while that session is still
live; a logged-out or expired session closes the socket, and the seat falls into the reconnect grace.
"""

import asyncio
import logging

from fastapi import APIRouter, WebSocket
from starlette.websockets import WebSocketDisconnect

from src.api.team_protocol import ProtocolError, parse_client_message
from src.core.config import get_settings
from src.schemas.team import BattleView, QueueView
from src.schemas.team_commands import Command, Hello
from src.services.auth.service import SESSION_COOKIE
from src.services.team.hub import Hub
from src.services.team.publisher import DisconnectReason

WS_POLICY_VIOLATION = 1008
WS_MESSAGE_TOO_BIG = 1009
WS_TRY_AGAIN = 1013
WS_REPLACED = 4000

logger = logging.getLogger(__name__)
router = APIRouter()


class Connection:
    """One WebSocket. `user_id` is set once the session has been verified by `hello`."""

    def __init__(self, ws: WebSocket, token: str | None) -> None:
        self.ws = ws
        self._outgoing = asyncio.Lock()
        self.token = token
        self.user_id: str | None = None
        self.closed = False  # set once the server has asked the socket to close

    async def send_json(self, data: object) -> None:
        try:
            # A phase timer and a player's command can publish to the same transport.
            async with self._outgoing:
                if not self.closed:
                    await self.ws.send_json(data)
        except RuntimeError, WebSocketDisconnect:
            pass  # The peer is gone; its close path releases the seat.

    async def welcome(self, callsign: str) -> None:
        await self.send_json({'type': 'welcome', 'callsign': callsign})

    async def battle(self, view: BattleView | None) -> None:
        await self.send_json({'type': 'battle', 'battle': view.model_dump(by_alias=True) if view else None})

    async def queue(self, view: QueueView | None, *, expired: bool = False) -> None:
        data: dict[str, object] = {'type': 'queue', 'queue': view.model_dump(by_alias=True) if view else None}
        if expired:
            data['reason'] = 'expired'
        await self.send_json(data)

    async def disconnect(self, reason: DisconnectReason) -> None:
        await self.close(WS_TRY_AGAIN if reason == 'retry' else WS_REPLACED)

    async def error(self, code: str, message: str) -> None:
        await self.send_json({'type': 'error', 'code': code, 'message': message})

    async def close(self, code: int) -> None:
        self.closed = True
        try:
            async with self._outgoing:
                await self.ws.close(code=code)
        except RuntimeError, WebSocketDisconnect:
            pass


def origin_allowed(origin: str | None, host: str | None, allowed: list[str]) -> bool:
    """Browsers always send Origin for WebSockets. Accept the request's own host or a configured origin."""
    if not origin:
        return False
    normalized = origin.rstrip('/')
    if allowed and normalized in allowed:
        return True
    if not host:
        return False
    netloc = normalized.split('://', 1)[-1]
    return netloc.lower() == host.lower()


async def _dispatch(hub: Hub, conn: Connection, command: Command) -> bool:
    """Verify the session for every command. Only a failed handshake forces a retry on lookup errors."""
    if not isinstance(command, Hello) and conn.user_id is None:
        await conn.error('hello_required', 'Спершу привітайтеся з сервером.')
        return True
    try:
        account = await hub.account(conn.token)
    except Exception:
        logger.exception('Session lookup failed for a battle command')
        await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')
        if isinstance(command, Hello):
            await conn.close(WS_TRY_AGAIN)
            return False
        return True

    if isinstance(command, Hello) and account is None:
        await conn.error('auth_required', 'Потрібен вхід в акаунт, щоб грати онлайн.')
        await conn.close(WS_POLICY_VIOLATION)
        return False
    expected = command.expected_uid if isinstance(command, Hello) else conn.user_id
    if account is None or (expected is not None and expected != account.user_id):
        await conn.error('session_ended', 'Сесію завершено. Увійдіть знову.')
        await conn.close(WS_POLICY_VIOLATION)
        return False
    if isinstance(command, Hello):
        await hub.hello(conn, account)
        return True
    await hub.handle(conn, account, command)
    return not conn.closed


@router.websocket('/ws/team')
async def team_socket(ws: WebSocket) -> None:
    if not origin_allowed(ws.headers.get('origin'), ws.headers.get('host'), get_settings().origins):
        await ws.close(code=WS_POLICY_VIOLATION)
        return

    await ws.accept()
    hub: Hub = ws.app.state.hub
    conn = Connection(ws, ws.cookies.get(SESSION_COOKIE))
    try:
        while True:
            message = await ws.receive()
            if message['type'] == 'websocket.disconnect':
                break
            raw = message.get('text')
            if not isinstance(raw, str):
                await conn.error('bad_request', 'Некоректне повідомлення.')
                continue
            try:
                command = parse_client_message(raw)
            except ProtocolError as error:
                await conn.error(error.code, error.message)
                if error.code == 'message_too_large':
                    await conn.close(WS_MESSAGE_TOO_BIG)
                    break
                continue
            if not await _dispatch(hub, conn, command):
                break
    except WebSocketDisconnect:
        pass
    finally:
        await hub.close(conn)
