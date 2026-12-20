from fastapi import APIRouter

from src.api.dependencies.database import DbSession
from src.schemas.leaderboards import OfflineLeaderboard, OnlineLeaderboard
from src.services import leaderboards as service

router = APIRouter(prefix='/leaderboards', tags=['leaderboards'])


@router.get('/offline')
async def offline(session: DbSession, limit: int = 50) -> OfflineLeaderboard:
    return await service.offline_leaderboard(session, limit)


@router.get('/online')
async def online(session: DbSession, limit: int = 50) -> OnlineLeaderboard:
    return await service.online_leaderboard(session, limit)
