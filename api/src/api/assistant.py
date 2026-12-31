"""Account-owned tutor credentials and temporary chat sessions."""

from fastapi import APIRouter, Depends

from src.api.dependencies import assistant as dependencies
from src.api.dependencies.assistant import (
    AccountOwner,
    ConnectionOwner,
    CurrentSession,
    SessionContext,
    SiteOrigin,
)
from src.api.dependencies.auth import OptionalUser
from src.api.dependencies.database import DbSession
from src.schemas.assistant import Ask, Connect, Provider
from src.services.assistant import keys, service, sessions

router = APIRouter(prefix='/assistant', tags=['assistant'], dependencies=[Depends(dependencies.no_store)])


@router.post('/availability')
async def availability(_site: SiteOrigin, user: OptionalUser, db: DbSession) -> dict[str, object]:
    saved = await keys.saved(db, str(user.id)) if user else []
    try:
        keys.cipher()
    except sessions.Disabled:
        return {'personal': False, 'saved': saved}
    return {'personal': True, 'saved': saved}


@router.post('/connect')
async def connect(
    data: Connect, owner: ConnectionOwner, context: SessionContext, db: DbSession
) -> dict[str, object]:
    return await service.connect(db, context, data, owner)


@router.post('/resume/{provider}')
async def resume(
    provider: Provider, owner: ConnectionOwner, context: SessionContext, db: DbSession
) -> dict[str, object]:
    return await service.resume(db, context, provider, owner)


@router.delete('/keys/{provider}', status_code=204)
async def forget(provider: Provider, owner: AccountOwner, context: SessionContext, db: DbSession) -> None:
    async with context.connections:
        await keys.remove(db, owner.account, provider)
        sessions.invalidate(context, owner.account, provider)


@router.delete('/session', status_code=204)
async def disconnect(owner: AccountOwner, context: SessionContext) -> None:
    if context.ticket in context.vault:
        sessions.current(context, owner.binding)
        sessions.revoke(context)


@router.post('/ask')
async def ask(data: Ask, session: CurrentSession, context: SessionContext, db: DbSession) -> dict[str, str]:
    key, _ = await keys.load(db, session.account, session.provider, session.revision)
    return await sessions.generate(context, session, key, data)
