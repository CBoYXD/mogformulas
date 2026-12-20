from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.ratings import OfflineRating, OnlineRating
from src.models.users import User


async def create_user(session: AsyncSession, *, username: str, password_hash: str, callsign: str) -> User:
    user = User(username=username, password_hash=password_hash, callsign=callsign)
    session.add(user)
    await session.flush()
    return user


async def get_by_username(session: AsyncSession, username: str) -> User | None:
    return (await session.execute(select(User).where(User.username == username))).scalar_one_or_none()


async def get_by_id(session: AsyncSession, user_id: UUID) -> User | None:
    return await session.get(User, user_id)


async def get_offline_rating(session: AsyncSession, user_id: UUID) -> OfflineRating | None:
    return await session.get(OfflineRating, user_id)


async def get_online_rating(session: AsyncSession, user_id: UUID) -> OnlineRating | None:
    return await session.get(OnlineRating, user_id)


async def rename_in_ratings(session: AsyncSession, user_id: UUID, callsign: str) -> None:
    """Keep the denormalised callsign of both rating rows in step with the profile."""
    for model in (OfflineRating, OnlineRating):
        await session.execute(update(model).where(model.user_id == user_id).values(callsign=callsign))


async def update_profile(
    session: AsyncSession,
    user: User,
    *,
    callsign: str | None,
    preferred_world: str | None,
    studied_count: int | None,
    mastered_count: int | None,
) -> None:
    if callsign is not None and callsign != user.callsign:
        user.callsign = callsign
        await rename_in_ratings(session, user.id, callsign)
    if preferred_world is not None:
        user.preferred_world = preferred_world
    if studied_count is not None:
        user.studied_count = studied_count
    if mastered_count is not None:
        user.mastered_count = mastered_count
