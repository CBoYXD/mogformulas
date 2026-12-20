"""CRUD operations for per-user synced learning progress."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.progress import UserProgress


async def get_progress(
    session: AsyncSession, user_id: UUID, *, for_update: bool = False
) -> UserProgress | None:
    stmt = select(UserProgress).where(UserProgress.user_id == user_id)
    if for_update:
        stmt = stmt.with_for_update()
    return await session.scalar(stmt)


async def upsert_progress(
    session: AsyncSession,
    user_id: UUID,
    *,
    srs: dict[str, object],
    courses: dict[str, object],
    games: dict[str, object],
    bot_history: list[dict[str, object]],
    appearance: dict[str, object],
) -> UserProgress:
    now = datetime.now(UTC)
    stmt = (
        insert(UserProgress)
        .values(
            user_id=user_id,
            srs=srs,
            courses=courses,
            games=games,
            bot_history=bot_history,
            appearance=appearance,
            revision=1,
            updated_at=now,
        )
        .on_conflict_do_update(
            index_elements=[UserProgress.user_id],
            set_={
                'srs': srs,
                'courses': courses,
                'games': games,
                'bot_history': bot_history,
                'appearance': appearance,
                'revision': UserProgress.revision + 1,
                'updated_at': now,
            },
        )
        .returning(UserProgress)
    )
    row = (await session.scalars(stmt.execution_options(populate_existing=True))).one()
    return row


async def delete_progress(session: AsyncSession, user_id: UUID) -> None:
    await session.execute(delete(UserProgress).where(UserProgress.user_id == user_id))
