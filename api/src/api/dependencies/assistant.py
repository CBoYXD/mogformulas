"""Validate browser origins, account cookies and the caller's right to use a tutor session."""

import asyncio
from typing import Annotated

from fastapi import Depends, Request, Response

from src.api.dependencies.auth import CurrentUser
from src.api.dependencies.database import DbSession
from src.core.config import get_settings
from src.services.assistant import service, sessions
from src.services.assistant.sessions import Disabled, Expired, Session
from src.services.auth.service import SESSION_COOKIE, hash_token

LOOPBACK = ('127.0.0.1', 'localhost', '::1')


async def session_context(request: Request) -> sessions.SessionContext:
    state = request.app.state
    if not hasattr(state, 'tutor_sessions'):
        state.tutor_sessions = {}
        state.tutor_connections = asyncio.Lock()
    return sessions.SessionContext(
        vault=state.tutor_sessions,
        connections=state.tutor_connections,
        ticket=request.headers.get('x-tutor-session', ''),
        is_disconnected=request.is_disconnected,
    )


SessionContext = Annotated[sessions.SessionContext, Depends(session_context)]


async def no_store(response: Response) -> None:
    response.headers['Cache-Control'] = 'no-store'


def origin(request: Request) -> str:
    if (
        request.headers.get('x-mog-tutor') != '1'
        or request.headers.get('sec-fetch-site', 'same-origin') != 'same-origin'
    ):
        return ''
    source = request.headers.get('origin', '')
    if source == f'https://{request.url.netloc}':
        return source
    if source == f'http://{request.url.netloc}' and request.url.hostname in LOOPBACK:
        return source
    return ''


async def require_site(request: Request) -> str:
    source = origin(request)
    settings = get_settings()
    if source and (
        (settings.environment == 'local' and request.url.hostname in LOOPBACK)
        or (source.startswith('https://') and source in settings.origins)
    ):
        return source
    raise Disabled


SiteOrigin = Annotated[str, Depends(require_site)]


async def account_owner(request: Request, source: SiteOrigin, user: CurrentUser) -> service.Owner:
    binding = hash_token(source + '|' + request.cookies[SESSION_COOKIE])
    uid = str(user.id)
    return service.Owner(binding, uid)


AccountOwner = Annotated[service.Owner, Depends(account_owner)]


async def connection_owner(request: Request, owner: AccountOwner, db: DbSession) -> service.Owner:
    state = request.app.state
    await service.check_battle(owner.account, state.hub, db)
    return owner


ConnectionOwner = Annotated[service.Owner, Depends(connection_owner)]


async def current_session(owner: ConnectionOwner, context: SessionContext) -> Session:
    session = sessions.current(context, owner.binding)
    if session.account != owner.account:
        raise Expired
    return session


CurrentSession = Annotated[Session, Depends(current_session)]
