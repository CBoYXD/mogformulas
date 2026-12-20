"""A local companion has one pending code. Awaiting a network response never reserves it."""

import asyncio
import secrets
from dataclasses import dataclass

from src.core.exceptions import BadRequest
from src.schemas.assistant import Ask, Connect
from src.services.assistant import permits, providers, sessions
from src.services.assistant.sessions import Expired, SessionContext

CODE_TTL_SECONDS = 180


@dataclass
class Pair:
    code: str
    data: Connect
    models: list[str]
    expiry: asyncio.TimerHandle


class Pairing:
    def __init__(self, trusted_origin: str) -> None:
        self._origin = trusted_origin
        self._pending: Pair | None = None
        self._revision = 0

    def forget(self) -> None:
        self._revision += 1
        if self._pending:
            self._pending.expiry.cancel()
            self._pending = None

    def revoke(self, context: SessionContext) -> None:
        self.forget()
        sessions.revoke_all(context)

    async def prepare(self, data: Connect) -> str:
        self.forget()
        revision = self._revision
        models = await providers.models(data.provider, data.key)
        if revision != self._revision:
            raise Expired
        self._pending = Pair(
            'mog-' + secrets.token_urlsafe(12),
            data,
            models,
            asyncio.get_running_loop().call_later(CODE_TTL_SECONDS, self.forget),
        )
        return self._pending.code

    async def redeem(self, context: SessionContext, code: str, permit: str) -> dict[str, object]:
        pair = self._pending
        if not pair or not secrets.compare_digest(pair.code, code):
            raise BadRequest('Неправильний або використаний код. Створіть новий код у локальному вікні.')
        owner = await permits.binding(self._origin, permit)
        # A second tab might have won the race or a revoke might have arrived mid-exchange.
        if pair is not self._pending:
            raise Expired
        self.forget()
        return sessions.create(context, pair.data, pair.models, owner)

    async def ask(self, context: SessionContext, data: Ask, permit: str) -> dict[str, str]:
        if context.ticket not in context.vault:
            raise Expired
        session = sessions.current(context, await permits.binding(self._origin, permit))
        return await sessions.generate(context, session, data)
