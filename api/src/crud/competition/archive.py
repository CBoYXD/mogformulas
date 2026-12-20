"""Storage for the server's account of a completed duel. The ratings service owns the transaction."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.competition import DuelAnswer, DuelDetails, DuelRecording
from src.models.ratings import OnlineRating
from src.schemas.ratings import DuelMetadata, RankedSeat


async def current_points(session: AsyncSession, user_ids: list[UUID]) -> dict[UUID, int]:
    rows = await session.execute(
        select(OnlineRating.user_id, OnlineRating.rating_points).where(OnlineRating.user_id.in_(user_ids))
    )
    return {uid: points for uid, points in rows}


async def write(
    session: AsyncSession, match_id: UUID, metadata: DuelMetadata, seats: tuple[RankedSeat, ...]
) -> None:
    # The participants are pending ORM inserts. Materialise the composite FK target in this transaction.
    await session.flush()
    session.add(
        DuelDetails(
            match_id=match_id,
            mode=metadata.mode,
            topic=metadata.topic,
            seconds=metadata.seconds,
            practice=metadata.practice,
            formula_ids=list(metadata.formula_ids) or None,
            prompts=[prompt.model_dump(mode='json') for prompt in metadata.prompts] or None,
        )
    )
    for seat in seats:
        for ordinal, row in enumerate(seat.reviews):
            session.add(
                DuelAnswer(
                    match_id=match_id,
                    user_id=seat.user_id,
                    ordinal=ordinal,
                    formula_id=row.formula_id,
                    topic=row.topic,
                    correct=row.given == row.expected,
                    elapsed_ms=row.elapsed_ms,
                    choice=row.choices.index(row.given) if row.given is not None else None,
                )
            )
        if metadata.prompts:
            session.add(DuelRecording(match_id=match_id, user_id=seat.user_id))


async def practice_details(session: AsyncSession, match_id: UUID) -> DuelMetadata | None:
    details = await session.scalar(
        select(DuelDetails).where(DuelDetails.match_id == match_id, DuelDetails.practice.is_not(None))
    )
    if details is None:
        return None
    return DuelMetadata(
        mode=details.mode,
        topic=details.topic,
        seconds=details.seconds,
        practice=details.practice,
        formula_ids=tuple(details.formula_ids or ()),
    )
