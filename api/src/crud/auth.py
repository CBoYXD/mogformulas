"""Session storage. Token generation, expiry policy and transactions belong to the service."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.ratings import OnlineRating
from src.models.users import User, UserSession


async def delete_expired_sessions(session: AsyncSession, user_id: UUID, now: datetime) -> None:
    await session.execute(
        delete(UserSession).where(UserSession.user_id == user_id, UserSession.expires_at <= now)
    )


def add_session(session: AsyncSession, *, user_id: UUID, token_hash: str, expires_at: datetime) -> None:
    session.add(UserSession(user_id=user_id, token_hash=token_hash, expires_at=expires_at))


async def get_session_user(session: AsyncSession, token_hash: str, now: datetime) -> User | None:
    statement = (
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == token_hash, UserSession.expires_at > now)
    )
    return (await session.execute(statement)).scalar_one_or_none()


async def delete_session(session: AsyncSession, token_hash: str) -> None:
    await session.execute(delete(UserSession).where(UserSession.token_hash == token_hash))


async def get_battle_account(
    session: AsyncSession, token_hash: str, now: datetime
) -> tuple[UUID, str, int | None] | None:
    """One lookup for authentication and the current rating of an online player."""
    row = (
        await session.execute(
            select(User.id, User.callsign, OnlineRating.rating_points)
            .join(UserSession, UserSession.user_id == User.id)
            .outerjoin(OnlineRating, OnlineRating.user_id == User.id)
            .where(
                UserSession.token_hash == token_hash,
                UserSession.expires_at > now,
            )
        )
    ).first()
    return (row.id, row.callsign, row.rating_points) if row else None
