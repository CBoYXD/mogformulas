"""One bounded read for the top standings and the caller's place, even when below the cut."""

from datetime import datetime
from typing import NamedTuple
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ratings import DRAW_TEAM_ID, START_RATING
from src.models.competition import DuelDetails
from src.models.ratings import TeamMatch, TeamMatchParticipant
from src.models.users import User


class SeasonRow(NamedTuple):
    uid: UUID
    callsign: str
    points: int
    wins: int
    draws: int
    matches: int
    place: int


async def standings(
    session: AsyncSession, start: datetime, end: datetime, uid: UUID | None, limit: int
) -> list[SeasonRow]:
    seat = TeamMatchParticipant
    totals = (
        select(
            seat.user_id,
            User.callsign,
            func.greatest(0, START_RATING + func.sum(seat.rating_delta)).label('points'),
            func.count().filter(seat.team_id == TeamMatch.winner_team_id).label('wins'),
            func.count().filter(TeamMatch.winner_team_id == DRAW_TEAM_ID).label('draws'),
            func.count().label('matches'),
        )
        .select_from(seat)
        .join(TeamMatch, TeamMatch.id == seat.match_id)
        .join(User, User.id == seat.user_id)
        .outerjoin(DuelDetails, DuelDetails.match_id == TeamMatch.id)
        .where(
            TeamMatch.created_at >= start,
            TeamMatch.created_at < end,
            TeamMatch.format.is_not(None),
            seat.rating_delta.is_not(None),
            DuelDetails.practice.is_(None),
        )
        .group_by(seat.user_id, User.callsign)
        .subquery()
    )
    place = func.row_number().over(order_by=(totals.c.points.desc(), totals.c.wins.desc(), totals.c.user_id))
    ranked = select(totals, place.label('place')).subquery()
    statement = (
        select(ranked).where(or_(ranked.c.place <= limit, ranked.c.user_id == uid)).order_by(ranked.c.place)
    )
    return [SeasonRow(*row) for row in await session.execute(statement)]
