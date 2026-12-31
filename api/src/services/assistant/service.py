"""Tutor model selection and competitive play restrictions."""

from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import Conflict
from src.schemas.assistant import Connect, Provider
from src.services.assistant import keys, providers, sessions
from src.services.ratings import minute
from src.services.team.hub import Hub


@dataclass(frozen=True)
class Owner:
    binding: str
    account: str


async def check_battle(uid: str, hub: Hub, db: AsyncSession) -> None:
    if hub.is_playing(uid):
        raise Conflict('Під час дуелі допомога ШІ вимкнена. Розберіть завдання після матчу.')
    if await minute.is_active(db, UUID(uid)):
        raise Conflict('Під час рейтингової хвилини допомога ШІ вимкнена. Поверніться після фінішу.')
    await db.commit()  # Release the connection while the provider validates the key.


async def connect(
    db: AsyncSession, context: sessions.SessionContext, data: Connect, owner: Owner
) -> dict[str, object]:
    keys.cipher()
    models = await providers.models(data.provider, data.key)
    # Never persist a new credential if this process cannot open its session.
    # Model discovery happens outside the lock and does not block other learners.
    async with context.connections:
        sessions.ensure_capacity(context, (owner.account, data.provider))
        revision = await keys.save(db, owner.account, data)
        sessions.invalidate(context, owner.account, data.provider)
        return sessions.create(context, data.provider, revision, models, owner.binding, owner.account)


async def resume(
    db: AsyncSession, context: sessions.SessionContext, provider: Provider, owner: Owner
) -> dict[str, object]:
    key, revision = await keys.load(db, owner.account, provider)
    models = await providers.models(provider, key)
    async with context.connections:
        # A second device may have removed/replaced the key during model discovery.
        await keys.check_revision(db, owner.account, provider, revision)
        return sessions.create(context, provider, revision, models, owner.binding, owner.account)
