"""One temporary capability per browser tab. Shared by site and loopback tutor processes."""

import asyncio
import secrets
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from pydantic import SecretStr

from src.core.exceptions import ApiError, BadRequest, Conflict
from src.schemas.assistant import Ask, Connect, Provider
from src.services.assistant import providers

LIFETIME_SECONDS = 30 * 60
MAX_SESSIONS = 64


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
    busy: bool = False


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
) -> dict[str, object]:
    vault = context.vault
    if len(vault) >= MAX_SESSIONS:
        raise Conflict('Забагато активних підключень. Спробуйте пізніше.')
    ticket = secrets.token_urlsafe(32)
    timer = asyncio.get_running_loop().call_later(LIFETIME_SECONDS, vault.pop, ticket, None)
    vault[ticket] = Session(data.provider, model_ids, data.key, owner, account, timer)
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
    session.busy = True
    pending = asyncio.create_task(providers.answer(session.provider, session.key, data))
    try:
        # A provider may still charge for work already accepted.
        while not pending.done():
            await asyncio.wait({pending}, timeout=0.3)
            if vault.get(ticket) is not session or await context.is_disconnected():
                raise Expired
        return {'reply': pending.result()}
    finally:
        if not pending.done():
            pending.cancel()
        await asyncio.gather(pending, return_exceptions=True)
        session.busy = False
