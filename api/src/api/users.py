from fastapi import APIRouter

from src.api.dependencies.auth import CurrentUser
from src.api.dependencies.database import DbSession
from src.schemas.users import PlayerAccount, ProfileUpdate
from src.services import users as service

router = APIRouter(prefix='/users', tags=['users'])


@router.put('/me')
async def update_me(data: ProfileUpdate, user: CurrentUser, session: DbSession) -> PlayerAccount:
    return await service.update_profile(session, user, data)
