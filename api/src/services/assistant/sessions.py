"""A temporary tutor connection and a bounded reply cache per browser tab."""

import asyncio
import hashlib
import secrets
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from uuid import UUID

from pydantic import SecretStr

from src.core.exceptions import ApiError, BadRequest, Conflict
from src.schemas.assistant import Ask, Provider
from src.services.assistant import providers

LIFETIME_SECONDS = 30 * 60
MAX_SESSIONS = 64
CACHE_SIZE = 8


def _cache_key(data: Ask) -> str | None:
    if data.history or data.photo:
        return None
    return hashlib.sha256(data.model_dump_json().encode('utf-8')).hexdigest()


class Disabled(ApiError):
    status_code = 403
    message = 'Цей спосіб підключення недоступний для сайту.'


class Expired(ApiError):
    status_code = 401
    message = 'Підключення завершилося. Підключіть модель знову.'


@dataclass
class Session:
    provider: Provider
    models: list[str]
    revision: UUID
    owner: str
    account: str
    timer: asyncio.TimerHandle
    busy: bool = False
    replies: OrderedDict[str, str] = field(default_factory=OrderedDict, repr=False)


@dataclass(frozen=True)
class SessionContext:
    """One call's ticket and cancellation signal with the process-local session store."""

    vault: dict[str, Session]
    ticket: str
    is_disconnected: Callable[[], Awaitable[bool]]
    connections: asyncio.Lock = field(default_factory=asyncio.Lock)


def ensure_capacity(context: SessionContext, replacing: tuple[str, Provider] | None = None) -> None:
    if len(context.vault) < MAX_SESSIONS:
        return
    if replacing and any((s.account, s.provider) == replacing for s in context.vault.values()):
        return
    raise Conflict('Забагато активних підключень. Спробуйте пізніше.')


def create(
    context: SessionContext,
    provider: Provider,
    revision: UUID,
    model_ids: list[str],
    owner: str,
    account: str,
) -> dict[str, object]:
    vault = context.vault
    ensure_capacity(context)
    ticket = secrets.token_urlsafe(32)
    timer = asyncio.get_running_loop().call_later(LIFETIME_SECONDS, vault.pop, ticket, None)
    vault[ticket] = Session(provider, model_ids, revision, owner, account, timer)
    return {'ticket': ticket, 'models': model_ids, 'lifetime': LIFETIME_SECONDS, 'provider': provider}


def current(context: SessionContext, owner: str) -> Session:
    session = context.vault.get(context.ticket)
    if not session or session.owner != owner:
        raise Expired
    return session


def revoke(context: SessionContext) -> None:
    session = context.vault.pop(context.ticket, None)
    if session:
        session.timer.cancel()


def invalidate(context: SessionContext, account: str, provider: Provider) -> None:
    for ticket, session in list(context.vault.items()):
        if session.account == account and session.provider == provider:
            session.timer.cancel()
            del context.vault[ticket]


def clear(vault: dict[str, Session]) -> None:
    for session in vault.values():
        session.timer.cancel()
    vault.clear()


async def generate(context: SessionContext, session: Session, key: SecretStr, data: Ask) -> dict[str, str]:
    if data.model not in session.models:
        raise BadRequest('Виберіть доступну модель у налаштуваннях.')
    vault = context.vault
    if session.busy or (
        session.account and any(s.busy and s.account == session.account for s in vault.values())
    ):
        raise Conflict('Дочекайтеся завершення попереднього запиту.')
    ticket = context.ticket
    if vault.get(ticket) is not session:
        raise Expired
    cache_key = _cache_key(data)
    if cache_key and cache_key in session.replies:
        session.replies.move_to_end(cache_key)
        return {'reply': session.replies[cache_key]}
    session.busy = True
    pending = asyncio.create_task(providers.answer(session.provider, key, data))
    try:
        # A provider may still charge for work already accepted.
        while not pending.done():
            await asyncio.wait({pending}, timeout=0.3)
            if vault.get(ticket) is not session or await context.is_disconnected():
                raise Expired
        reply = pending.result()
        if cache_key:
            session.replies[cache_key] = reply
            session.replies.move_to_end(cache_key)
            while len(session.replies) > CACHE_SIZE:
                session.replies.popitem(last=False)
        return {'reply': reply}
    finally:
        if not pending.done():
            pending.cancel()
        await asyncio.gather(pending, return_exceptions=True)
        session.busy = False
