"""Account-bound offline-first learning progress sync endpoints."""

from fastapi import APIRouter, Depends, Response

from src.api.dependencies.auth import CurrentUser
from src.api.dependencies.database import DbSession
from src.schemas.progress import ProgressPayload, ProgressState
from src.services import progress as service


async def _no_store(response: Response) -> None:
    response.headers['Cache-Control'] = 'no-store'


router = APIRouter(prefix='/progress', tags=['progress'], dependencies=[Depends(_no_store)])


@router.get('')
async def get_progress(user: CurrentUser, session: DbSession) -> ProgressState:
    return await service.get_state(session, user)


@router.post('/sync')
async def sync_progress(data: ProgressPayload, user: CurrentUser, session: DbSession) -> ProgressState:
    return await service.sync_state(session, user, data)


@router.delete('', status_code=204)
async def reset_progress(user: CurrentUser, session: DbSession) -> None:
    await service.reset_state(session, user)
