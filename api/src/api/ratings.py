from fastapi import APIRouter, Response

from src.api.dependencies.auth import CurrentUser
from src.api.dependencies.database import DbSession
from src.schemas.minute import Attempt, Board, Pick
from src.schemas.ratings import OfflineResult, OfflineStats
from src.services.ratings import minute, service

router = APIRouter(prefix='/ratings', tags=['ratings'])


@router.post('/offline')
async def submit_offline(data: OfflineResult, user: CurrentUser, session: DbSession) -> OfflineStats:
    return await service.record_offline_session(session, user, data)


@router.get('/minute/board')
async def board(session: DbSession) -> Board:
    return await minute.board(session)


@router.get('/minute')
async def state(user: CurrentUser, session: DbSession, response: Response) -> Attempt | None:
    response.headers['Cache-Control'] = 'no-store'
    return await minute.state(session, user.id)


@router.post('/minute/start')
async def start(user: CurrentUser, session: DbSession) -> Attempt:
    return await minute.start(session, user.id)


@router.post('/minute/answer')
async def answer(data: Pick, user: CurrentUser, session: DbSession) -> Attempt:
    return await minute.answer(session, user.id, data)
