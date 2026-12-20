"""Persistence for ranked attempts. The service owns each transaction."""

from datetime import date, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ratings import MINUTE_LIMIT
from src.models.ratings import RankedMinute
from src.models.users import User


async def get_attempt(
    session: AsyncSession, day: date, user_id: UUID, *, lock: bool = False
) -> RankedMinute | None:
    return await session.get(RankedMinute, (day, user_id), with_for_update=lock)


async def get_or_create_attempt(
    session: AsyncSession, day: date, user_id: UUID, now: datetime, seed: int
) -> RankedMinute:
    await session.execute(
        insert(RankedMinute)
        .values(day=day, user_id=user_id, started_at=now, seed=seed, choices=[], score=0)
        .on_conflict_do_nothing()
    )
    row = await get_attempt(session, day, user_id)
    assert row is not None
    return row


def append_choice(row: RankedMinute, choice: int, *, points: int) -> None:
    # Replace the PostgreSQL array so SQLAlchemy tracks this change on the locked attempt.
    row.choices = [*row.choices, choice]
    row.score += points


async def standings(session: AsyncSession, day: date, cutoff: datetime) -> list[tuple[UUID, str, int, int]]:
    n = func.cardinality(RankedMinute.choices)
    query = (
        select(User.id, User.callsign, RankedMinute.score, n)
        .join(RankedMinute, RankedMinute.user_id == User.id)
        .where(RankedMinute.day == day, n > 0, (RankedMinute.started_at <= cutoff) | (n >= MINUTE_LIMIT))
        .order_by(RankedMinute.score.desc(), n, RankedMinute.user_id)
        .limit(50)
    )
    rows = await session.execute(query)
    return [(uid, name, score, count) for uid, name, score, count in rows]
