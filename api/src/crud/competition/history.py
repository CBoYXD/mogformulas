"""Pair history and per-topic comparisons come from completed seats and server-observed answers."""

from typing import NamedTuple
from uuid import UUID

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from src.models.competition import DuelAnswer, DuelDetails
from src.models.ratings import TeamMatch, TeamMatchParticipant
from src.schemas.competition import Encounter


class AccuracyRow(NamedTuple):
    uid: UUID
    key: str
    answered: int
    correct: int


async def encounters(session: AsyncSession, uid: UUID, friend: UUID) -> list[Encounter]:
    mine = aliased(TeamMatchParticipant)
    theirs = aliased(TeamMatchParticipant)
    query = (
        select(
            TeamMatch.created_at.label('played_at'),
            func.coalesce(DuelDetails.practice, DuelDetails.mode, TeamMatch.world).label('mode'),
            TeamMatch.format,
            DuelDetails.topic,
            mine.score.label('my_score'),
            theirs.score.label('their_score'),
            mine.rating_delta.label('delta'),
        )
        .select_from(TeamMatch)
        .join(mine, and_(mine.match_id == TeamMatch.id, mine.user_id == uid))
        .join(theirs, and_(theirs.match_id == TeamMatch.id, theirs.user_id == friend))
        .outerjoin(DuelDetails, DuelDetails.match_id == TeamMatch.id)
        .where(
            TeamMatch.player_count == 2,
            TeamMatch.format.is_not(None),
            mine.score.is_not(None),
            theirs.score.is_not(None),
            mine.rating_delta.is_not(None),
        )
        .order_by(TeamMatch.created_at.desc(), TeamMatch.id.desc())
    )
    return [Encounter.model_validate(row) for row in (await session.execute(query)).mappings()]


async def by_topic(session: AsyncSession, uid: UUID, friend: UUID) -> list[AccuracyRow]:
    query = (
        select(DuelAnswer.user_id, DuelAnswer.topic, func.count(), func.count().filter(DuelAnswer.correct))
        .where(DuelAnswer.user_id.in_((uid, friend)))
        .group_by(DuelAnswer.user_id, DuelAnswer.topic)
    )
    return [AccuracyRow(*row) for row in await session.execute(query)]


async def recent_by_formula(session: AsyncSession, uid: UUID, friend: UUID, limit: int) -> list[AccuracyRow]:
    # Match UUIDs have server-generated v7 timestamps. Ordinal disambiguates repeats in a single game.
    recent = (
        select(
            DuelAnswer.user_id,
            DuelAnswer.formula_id,
            DuelAnswer.correct,
            func.row_number()
            .over(
                partition_by=(DuelAnswer.user_id, DuelAnswer.formula_id),
                order_by=(DuelAnswer.match_id.desc(), DuelAnswer.ordinal.desc()),
            )
            .label('position'),
        )
        .where(DuelAnswer.user_id.in_((uid, friend)), DuelAnswer.formula_id.is_not(None))
        .subquery()
    )
    query = (
        select(recent.c.user_id, recent.c.formula_id, func.count(), func.count().filter(recent.c.correct))
        .where(recent.c.position <= limit)
        .group_by(recent.c.user_id, recent.c.formula_id)
    )
    return [AccuracyRow(*row) for row in await session.execute(query)]
