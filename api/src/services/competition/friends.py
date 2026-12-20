"""Invitation consent and explicit, replaceable imports of local learning difficulties."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BadRequest, Conflict, NotFound
from src.crud.competition import friends as repo
from src.crud.users import get_by_username
from src.schemas.competition import Friends, Peer
from src.services.team.catalog import CATALOG


def _peer(row: repo.Relation) -> Peer:
    return Peer(uid=row.uid, callsign=row.callsign, rating=row.rating)


async def require_friend(session: AsyncSession, uid: UUID, peer: UUID) -> Peer:
    accepted = await repo.relations(session, uid, peer)
    if not accepted:
        raise NotFound('Спочатку підтвердьте дружбу.')
    return _peer(accepted[0])


async def overview(session: AsyncSession, uid: UUID) -> Friends:
    contacts = await repo.relations(session, uid)
    weak = await repo.selections(session, uid)
    return Friends(
        friends=[_peer(row) for row in contacts if row.accepted],
        outgoing=[_peer(row) for row in contacts if not row.accepted and row.sender == uid],
        incoming=[_peer(row) for row in contacts if not row.accepted and row.sender != uid],
        weak_formula_ids=weak.get(uid, []),
    )


async def invite(session: AsyncSession, uid: UUID, username: str) -> None:
    target = await get_by_username(session, username)
    if target is None:
        raise NotFound('Гравця з таким логіном не знайдено.')
    if target.id == uid:
        raise BadRequest('Оберіть іншого гравця.')
    if not await repo.invite(session, uid, target.id):
        raise Conflict('Ви вже друзі або маєте відкритий запит.')
    await session.commit()


async def accept(session: AsyncSession, uid: UUID, sender: UUID) -> None:
    if not await repo.accept(session, uid, sender):
        raise NotFound('Немає такого вхідного запиту.')
    await session.commit()


async def remove(session: AsyncSession, uid: UUID, peer: UUID) -> None:
    if not await repo.remove(session, uid, peer):
        raise NotFound('Запит або дружбу вже видалено.')
    await session.commit()


async def set_weaknesses(session: AsyncSession, uid: UUID, keys: list[str]) -> None:
    if len(set(keys)) != len(keys) or any(key not in CATALOG for key in keys):
        raise BadRequest('Оберіть різні формули з каталогу.')
    await repo.save_selection(session, uid, keys)
    await session.commit()
