"""HTTP endpoints for private tutors, school Ollama and local companion admission."""

from fastapi import APIRouter, Depends, Request

from src.api.dependencies import assistant as dependencies
from src.api.dependencies.assistant import (
    ConnectionOwner,
    CurrentSession,
    PermitBinding,
    PermitOwner,
    Permits,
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


@router.delete('/session', dependencies=[Depends(dependencies.require_disconnect)], status_code=204)
async def disconnect(context: SessionContext) -> None:
    sessions.revoke(context)


@router.post('/ask')
async def ask(data: Ask, session: CurrentSession, context: SessionContext) -> dict[str, str]:
    return await sessions.generate(context, session, data)


@router.post('/permit')
async def permit(owner: PermitOwner, active: Permits) -> dict[str, str]:
    return {'permit': service.issue_permit(active, owner)}


@router.post('/consume', dependencies=[Depends(dependencies.require_companion)])
async def consume(binding: PermitBinding) -> dict[str, str]:
    return {'binding': binding}
