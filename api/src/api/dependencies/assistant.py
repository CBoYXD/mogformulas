"""Validate browser origins, account cookies and the caller's right to use a tutor session."""

from typing import Annotated

from fastapi import Depends, Request, Response

from src.core.config import TutorSettings, get_settings
from src.core.exceptions import NotAuthenticated
from src.schemas.assistant import Connect, Permit, Provider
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


async def permits(request: Request) -> dict[str, service.Owner]:
    state = request.app.state
    if not hasattr(state, 'tutor_permits'):
        state.tutor_permits = {}
    active: dict[str, service.Owner] = state.tutor_permits
    return active


async def check_battle(request: Request, uid: str | None) -> None:
    if uid:
        state = request.app.state
        await service.check_battle(uid, state.hub, state.sessionmaker)


SessionContext = Annotated[sessions.SessionContext, Depends(session_context)]
Permits = Annotated[dict[str, service.Owner], Depends(permits)]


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


def school(source: str) -> bool:
    return source.startswith('https://') and source == TutorSettings().school_origin


def personal(request: Request, source: str) -> bool:
    # A shared origin always wins over a conflicting private setting.
    if not source or school(source):
        return False
    if get_settings().environment == 'local' and request.url.hostname in LOOPBACK:
        return True
    return source.startswith('https://') and source == TutorSettings().personal_origin


async def require_site(request: Request) -> str:
    source = origin(request)
    if not source:
        raise Disabled
    return source


async def require_companion(request: Request) -> None:
    if request.headers.get('x-mog-companion') != '1' or request.headers.get('origin'):
        raise Disabled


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
    result = {'personal': personal(request, source)}
    if school(source):
        try:
            result['school'] = bool(await account_id(request))
        except Expired:
            result['school'] = False
    return result


SiteOrigin = Annotated[str, Depends(require_site)]


async def connection_owner(data: Connect, request: Request, source: SiteOrigin) -> service.Owner:
    uid = None
    if school(source):
        if data.provider is not Provider.OLLAMA:
            raise Disabled
        uid = await account_id(request)
        if not uid:
            raise NotAuthenticated
        await check_battle(request, uid)
    elif not personal(request, source):
        raise Disabled
    return service.Owner(owner(request, source), uid)


async def require_disconnect(request: Request, source: SiteOrigin, context: SessionContext) -> None:
    if school(source):
        sessions.current(context, owner(request, source))


async def current_session(request: Request, source: SiteOrigin, context: SessionContext) -> Session:
    session = sessions.current(context, owner(request, source))
    uid = await account_id(request)
    if school(source):
        if not uid or session.account != uid or session.provider is not Provider.OLLAMA:
            raise Disabled
    elif not personal(request, source):
        raise Disabled
    await check_battle(request, uid)
    return session


async def permit_owner(request: Request, source: SiteOrigin) -> service.Owner:
    uid = await account_id(request)
    await check_battle(request, uid)
    return service.Owner(owner(request, source), uid)


async def permit_binding(request: Request, data: Permit, active: Permits) -> str:
    grant = service.consume_permit(active, data.permit)
    await check_battle(request, grant.account)
    return grant.binding


PermitBinding = Annotated[str, Depends(permit_binding)]
ConnectionOwner = Annotated[service.Owner, Depends(connection_owner)]
PermitOwner = Annotated[service.Owner, Depends(permit_owner)]
CurrentSession = Annotated[Session, Depends(current_session)]
