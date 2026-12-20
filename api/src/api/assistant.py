"""HTTP endpoints for cloud AI tutor sessions (server key or private BYOK)."""

from fastapi import APIRouter, Depends, Request

from src.api.dependencies import assistant as dependencies
from src.api.dependencies.assistant import (
    ConnectionOwner,
    CurrentSession,
    ServerOwner,
    SessionContext,
)
from src.schemas.assistant import Ask, Connect
from src.services.assistant import service, sessions

router = APIRouter(prefix='/assistant', tags=['assistant'], dependencies=[Depends(dependencies.no_store)])


@router.post('/availability')
async def availability(request: Request) -> dict[str, bool]:
    return await dependencies.availability(request)


@router.post('/connect')
async def connect(data: Connect, owner: ConnectionOwner, context: SessionContext) -> dict[str, object]:
    return await service.connect(context, data, owner)


@router.post('/connect-server')
async def connect_server(owner: ServerOwner, context: SessionContext) -> dict[str, object]:
    return await service.connect_server(context, owner)


@router.delete('/session', status_code=204)
async def disconnect(context: SessionContext) -> None:
    sessions.revoke(context)


@router.post('/ask')
async def ask(data: Ask, session: CurrentSession, context: SessionContext) -> dict[str, str]:
    return await sessions.generate(context, session, data)
