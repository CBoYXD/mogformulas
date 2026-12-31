"""PostgreSQL stores only encrypted account credentials."""

from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.users import TutorKey


async def saved(db: AsyncSession, uid: UUID) -> list[str]:
    return sorted(await db.scalars(select(TutorKey.provider).where(TutorKey.user_id == uid)))


async def get(db: AsyncSession, uid: UUID, provider: str) -> TutorKey | None:
    return await db.get(TutorKey, (uid, provider))


async def revision(db: AsyncSession, uid: UUID, provider: str) -> UUID | None:
    return await db.scalar(
        select(TutorKey.revision).where(TutorKey.user_id == uid, TutorKey.provider == provider)
    )


async def upsert(db: AsyncSession, uid: UUID, provider: str, revision: UUID, ciphertext: bytes) -> None:
    values = {'revision': revision, 'ciphertext': ciphertext}
    stmt = insert(TutorKey).values(user_id=uid, provider=provider, **values)
    await db.execute(stmt.on_conflict_do_update(index_elements=['user_id', 'provider'], set_=values))


async def remove(db: AsyncSession, uid: UUID, provider: str) -> None:
    await db.execute(delete(TutorKey).where(TutorKey.user_id == uid, TutorKey.provider == provider))
