"""A temporary tutor connection and a bounded reply cache per browser tab."""

import asyncio
import hashlib
import secrets
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime

from pydantic import SecretStr

from src.core.config import TutorSettings
from src.core.exceptions import ApiError, BadRequest, Conflict
from src.schemas.assistant import Ask, Connect, Provider
from src.services.assistant import providers

LIFETIME_SECONDS = 30 * 60
MAX_SESSIONS = 64
CACHE_SIZE = 8
_daily_usage: dict[tuple[str, str], int] = {}


def _cache_key(data: Ask) -> str | None:
    if data.history or data.photo:
        return None
    return hashlib.sha256(data.model_dump_json().encode('utf-8')).hexdigest()


def _quota_key(session: Session) -> tuple[str, str]:
    day = datetime.now(UTC).date().isoformat()
    return (session.account or session.owner, day)


def _check_quota(session: Session) -> None:
    if not session.is_server:
        return
    limit = TutorSettings().daily_limit
    if limit <= 0:
        return
    used = _daily_usage.get(_quota_key(session), 0)
    if used >= limit:
        raise Conflict(f'Вичерпано денний ліміт запитів до ШІ ({limit}). Спробуйте завтра.')


def _bump_quota(session: Session) -> None:
    if not session.is_server:
        return
    limit = TutorSettings().daily_limit
    if limit <= 0:
        return
    key = _quota_key(session)
    if len(_daily_usage) > 4096:
        stale = [k for k in _daily_usage if k[1] != key[1]]
        for k in stale:
            del _daily_usage[k]
        if len(_daily_usage) > 4096:
            _daily_usage.clear()
    _daily_usage[key] = _daily_usage.get(key, 0) + 1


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
    key: SecretStr | None
    owner: str
    account: str | None
    timer: asyncio.TimerHandle
    is_server: bool = False
    busy: bool = False
    replies: OrderedDict[str, str] = field(default_factory=OrderedDict, repr=False)


@dataclass(frozen=True)
class SessionContext:
    """One call's ticket and cancellation signal with the process-local session store."""

    vault: dict[str, Session]
    ticket: str
    is_disconnected: Callable[[], Awaitable[bool]]


def create(
    context: SessionContext,
    data: Connect,
    model_ids: list[str],
    owner: str,
    account: str | None = None,
    is_server: bool = False,
) -> dict[str, object]:
    vault = context.vault
    if len(vault) >= MAX_SESSIONS:
        raise Conflict('Забагато активних підключень. Спробуйте пізніше.')
    ticket = secrets.token_urlsafe(32)
    timer = asyncio.get_running_loop().call_later(LIFETIME_SECONDS, vault.pop, ticket, None)
    vault[ticket] = Session(data.provider, model_ids, data.key, owner, account, timer, is_server=is_server)
    return {'ticket': ticket, 'models': model_ids, 'lifetime': LIFETIME_SECONDS, 'provider': data.provider}


def current(context: SessionContext, owner: str) -> Session:
    session = context.vault.get(context.ticket)
    if not session or session.owner != owner:
        raise Expired
    return session


def revoke(context: SessionContext) -> None:
    session = context.vault.pop(context.ticket, None)
    if session:
        session.timer.cancel()


def revoke_all(context: SessionContext) -> None:
    clear(context.vault)


def clear(vault: dict[str, Session]) -> None:
    for session in vault.values():
        session.timer.cancel()
    vault.clear()


async def generate(context: SessionContext, session: Session, data: Ask) -> dict[str, str]:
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
    _check_quota(session)
    session.busy = True
    pending = asyncio.create_task(providers.answer(session.provider, session.key, data))
    try:
        # A provider may still charge for work already accepted.
        while not pending.done():
            await asyncio.wait({pending}, timeout=0.3)
            if vault.get(ticket) is not session or await context.is_disconnected():
                raise Expired
        reply = pending.result()
        _bump_quota(session)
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
