from sqlalchemy.ext.asyncio import AsyncSession

from src.core.users import MAX_COUNT
from src.crud import users as repo
from src.models.users import User
from src.schemas.ratings import OfflineStats, OnlineStats
from src.schemas.users import PlayerAccount, ProfileUpdate


async def build_account(session: AsyncSession, user: User) -> PlayerAccount:
    """The account with its rating summaries; missing rating rows read as zeros / 1000 points."""
    offline_row = await repo.get_offline_rating(session, user.id)
    online_row = await repo.get_online_rating(session, user.id)
    return PlayerAccount(
        uid=str(user.id),
        username=user.username,
        callsign=user.callsign,
        preferred_world=user.preferred_world,
        studied_count=user.studied_count,
        mastered_count=user.mastered_count,
        offline=OfflineStats.model_validate(offline_row, from_attributes=True)
        if offline_row
        else OfflineStats(),
        online=OnlineStats.model_validate(online_row, from_attributes=True) if online_row else OnlineStats(),
    )


async def update_profile(session: AsyncSession, user: User, data: ProfileUpdate) -> PlayerAccount:
    await repo.update_profile(
        session,
        user,
        callsign=data.callsign,
        preferred_world=data.preferred_world,
        studied_count=min(data.studied_count, MAX_COUNT) if data.studied_count is not None else None,
        mastered_count=min(data.mastered_count, MAX_COUNT) if data.mastered_count is not None else None,
    )
    await session.commit()
    return await build_account(session, user)
