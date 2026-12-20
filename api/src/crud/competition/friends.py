"""One canonical row per pair makes competing invitations and accepts atomic."""

from typing import NamedTuple
from uuid import UUID

from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ratings import START_RATING
from src.models.competition import Friendship, WeakSelection
from src.models.ratings import OnlineRating
from src.models.users import User


class Relation(NamedTuple):
    uid: UUID
    callsign: str
    rating: int
    sender: UUID
    accepted: bool


async def invite(session: AsyncSession, sender: UUID, target: UUID) -> bool:
    statement = (
        insert(Friendship)
        .values(first_id=min(sender, target), second_id=max(sender, target), sender_id=sender)
        .on_conflict_do_nothing()
        .returning(Friendship.first_id)
    )
    return await session.scalar(statement) is not None


async def accept(session: AsyncSession, recipient: UUID, sender: UUID) -> bool:
    statement = (
        update(Friendship)
        .where(
            Friendship.first_id == min(recipient, sender),
            Friendship.second_id == max(recipient, sender),
            Friendship.sender_id == sender,
            Friendship.accepted.is_(False),
        )
        .values(accepted=True)
        .returning(Friendship.first_id)
    )
    return await session.scalar(statement) is not None


async def remove(session: AsyncSession, uid: UUID, peer: UUID) -> bool:
    statement = (
        delete(Friendship)
        .where(Friendship.first_id == min(uid, peer), Friendship.second_id == max(uid, peer))
        .returning(Friendship.first_id)
    )
    return await session.scalar(statement) is not None


async def relations(session: AsyncSession, uid: UUID, peer: UUID | None = None) -> list[Relation]:
    statement = (
        select(
            User.id,
            User.callsign,
            func.coalesce(OnlineRating.rating_points, START_RATING),
            Friendship.sender_id,
            Friendship.accepted,
        )
        .select_from(Friendship)
        .join(
            User,
            or_(
                and_(Friendship.first_id == uid, User.id == Friendship.second_id),
                and_(Friendship.second_id == uid, User.id == Friendship.first_id),
            ),
        )
        .outerjoin(OnlineRating, OnlineRating.user_id == User.id)
        .order_by(Friendship.created_at.desc(), User.id)
    )
    if peer is not None:
        # Keep the consent stable until the comparison or replay read is complete.
        statement = statement.where(User.id == peer, Friendship.accepted).with_for_update(
            read=True, of=Friendship
        )
    return [Relation(*row) for row in await session.execute(statement)]


async def selections(session: AsyncSession, *uids: UUID) -> dict[UUID, list[str]]:
    query = select(WeakSelection).where(WeakSelection.user_id.in_(uids))
    return {row.user_id: row.formula_ids for row in await session.scalars(query)}


async def save_selection(session: AsyncSession, uid: UUID, ids: list[str]) -> None:
    if not ids:
        await session.execute(delete(WeakSelection).where(WeakSelection.user_id == uid))
        return
    statement = insert(WeakSelection).values(user_id=uid, formula_ids=ids)
    await session.execute(
        statement.on_conflict_do_update(
            index_elements=[WeakSelection.user_id], set_={'formula_ids': statement.excluded.formula_ids}
        )
    )
