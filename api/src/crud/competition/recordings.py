"""Find recordings without reading the answer key. Fetch a tape only for a checked playback request."""

from uuid import UUID

from sqlalchemy import and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.competition import DuelAnswer, DuelDetails, DuelRecording
from src.models.ratings import TeamMatch, TeamMatchParticipant
from src.schemas.competition import Recording


async def list_for(session: AsyncSession, uid: UUID, *, shared_only: bool) -> list[Recording]:
    seat = TeamMatchParticipant
    rec = DuelRecording
    query = (
        select(
            rec.id,
            TeamMatch.created_at.label('played_at'),
            DuelDetails.topic,
            func.jsonb_array_length(DuelDetails.prompts).label('rounds'),
            DuelDetails.seconds,
            seat.score,
            rec.shared,
        )
        .select_from(rec)
        .join(TeamMatch, TeamMatch.id == rec.match_id)
        .join(DuelDetails, DuelDetails.match_id == rec.match_id)
        .join(seat, and_(seat.match_id == rec.match_id, seat.user_id == rec.user_id))
        .where(rec.user_id == uid)
        .order_by(TeamMatch.created_at.desc(), TeamMatch.id.desc())
    )
    if shared_only:
        query = query.where(rec.shared)
    return [Recording.model_validate(row) for row in (await session.execute(query)).mappings()]


async def set_sharing(session: AsyncSession, uid: UUID, recording_id: UUID, shared: bool) -> bool:
    statement = (
        update(DuelRecording)
        .where(DuelRecording.id == recording_id, DuelRecording.user_id == uid)
        .values(shared=shared)
        .returning(DuelRecording.id)
    )
    return await session.scalar(statement) is not None


async def shared(session: AsyncSession, recording_id: UUID) -> DuelRecording | None:
    return await session.scalar(
        select(DuelRecording)
        .where(DuelRecording.id == recording_id, DuelRecording.shared)
        .with_for_update(read=True)
    )


async def tape(session: AsyncSession, rec: DuelRecording) -> tuple[DuelDetails, list[DuelAnswer]]:
    details = (await session.scalars(select(DuelDetails).where(DuelDetails.match_id == rec.match_id))).one()
    answers = await session.scalars(
        select(DuelAnswer)
        .where(DuelAnswer.match_id == rec.match_id, DuelAnswer.user_id == rec.user_id)
        .order_by(DuelAnswer.ordinal)
    )
    return details, list(answers)
