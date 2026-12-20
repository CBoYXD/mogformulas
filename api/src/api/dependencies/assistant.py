"""Validate browser origins, account cookies and the caller's right to use a tutor session."""

from typing import Annotated

from fastapi import Depends, Request, Response

from src.core.config import TutorSettings, get_settings
from src.core.exceptions import NotAuthenticated
from src.services.assistant import service, sessions
from src.services.assistant.sessions import Disabled, Expired, Session
from src.services.auth.service import SESSION_COOKIE, hash_token
from src.services.team.hub import Hub

LOOPBACK = ('127.0.0.1', 'localhost', '::1')


async def session_context(request: Request) -> sessions.SessionContext:
    state = request.app.state
    if not hasattr(state, 'tutor_sessions'):
        state.tutor_sessions = {}
    return sessions.SessionContext(
        vault=state.tutor_sessions,
        ticket=request.headers.get('x-tutor-session', ''),
        is_disconnected=request.is_disconnected,
    )


async def check_battle(request: Request, uid: str | None) -> None:
    if uid:
        state = request.app.state
        await service.check_battle(uid, state.hub, state.sessionmaker)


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


def personal(request: Request, source: str) -> bool:
    if not source:
        return False
    if get_settings().environment == 'local' and request.url.hostname in LOOPBACK:
        return True
    return source.startswith('https://') and source == TutorSettings().personal_origin


async def require_site(request: Request) -> str:
    source = origin(request)
    if not source:
        raise Disabled
    return source


def owner(request: Request, source: str) -> str:
    return hash_token(source + '|' + request.cookies.get(SESSION_COOKIE, ''))


async def account_id(request: Request) -> str | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    hub: Hub = request.app.state.hub
    account = await hub.account(token)
    if account is None:
        raise Expired
    return account.user_id


async def availability(request: Request) -> dict[str, bool]:
    source = origin(request)
    return {
        'personal': personal(request, source),
        'server': bool(source and service.server_config() is not None),
    }


SiteOrigin = Annotated[str, Depends(require_site)]


async def connection_owner(request: Request, source: SiteOrigin) -> service.Owner:
    if not personal(request, source):
        raise Disabled
    uid = await account_id(request)
    await check_battle(request, uid)
    return service.Owner(owner(request, source), uid)


async def server_owner(request: Request, source: SiteOrigin) -> service.Owner:
    if service.server_config() is None:
        raise Disabled
    uid = await account_id(request)
    if uid is None:
        raise NotAuthenticated
    await check_battle(request, uid)
    return service.Owner(owner(request, source), uid)


async def current_session(request: Request, source: SiteOrigin, context: SessionContext) -> Session:
    session = sessions.current(context, owner(request, source))
    uid = await account_id(request)
    if session.is_server:
        if service.server_config() is None:
            raise Disabled
        if uid is None:
            raise NotAuthenticated
    elif not personal(request, source):
        raise Disabled
    await check_battle(request, uid)
    return session


ConnectionOwner = Annotated[service.Owner, Depends(connection_owner)]
ServerOwner = Annotated[service.Owner, Depends(server_owner)]
CurrentSession = Annotated[Session, Depends(current_session)]
