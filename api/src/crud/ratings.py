from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ratings import DRAW_TEAM_ID, RATING_FLOOR, START_RATING
from src.models.ratings import OfflineRating, OnlineRating, TeamMatch, TeamMatchParticipant
from src.schemas.ratings import RankedBattle, SettledSeat


async def add_offline_session(
    session: AsyncSession,
    user_id: UUID,
    callsign: str,
    *,
    score: int,
    correct: int,
    answered: int,
    streak: int,
) -> OfflineRating:
    """Atomic upsert: totals add up, bests take the maximum, one more game played."""
    statement = insert(OfflineRating).values(
        user_id=user_id,
        callsign=callsign,
        total_score=score,
        best_score=score,
        games_played=1,
        total_correct=correct,
        total_answered=answered,
        best_streak=streak,
    )
    excluded = statement.excluded
    upsert = statement.on_conflict_do_update(
        index_elements=[OfflineRating.user_id],
        set_={
            'callsign': excluded.callsign,
            'total_score': OfflineRating.total_score + excluded.total_score,
            'best_score': func.greatest(OfflineRating.best_score, excluded.best_score),
            'games_played': OfflineRating.games_played + 1,
            'total_correct': OfflineRating.total_correct + excluded.total_correct,
            'total_answered': OfflineRating.total_answered + excluded.total_answered,
            'best_streak': func.greatest(OfflineRating.best_streak, excluded.best_streak),
            'updated_at': func.now(),
        },
    ).returning(OfflineRating)
    row: OfflineRating = (await session.execute(upsert)).scalar_one()
    return row


async def lock_online_rows(
    session: AsyncSession, seats: list[tuple[UUID, str]]
) -> dict[UUID, tuple[int, int]]:
    """Creates missing online rating rows at the start rating, then locks every row in user-id order.

    Returns `(rating_points, matches_played)` each account holds before this match. Locking in one fixed
    order keeps concurrent settlements that share players from deadlocking.
    """
    if seats:
        await session.execute(
            insert(OnlineRating)
            .values(
                [
                    {'user_id': user_id, 'callsign': callsign, 'rating_points': START_RATING}
                    for user_id, callsign in seats
                ]
            )
            .on_conflict_do_nothing(index_elements=[OnlineRating.user_id])
        )
    rows = await session.execute(
        select(OnlineRating.user_id, OnlineRating.rating_points, OnlineRating.matches_played)
        .where(OnlineRating.user_id.in_([user_id for user_id, _ in seats]))
        .order_by(OnlineRating.user_id)
        .with_for_update()
    )
    return {user_id: (points, matches) for user_id, points, matches in rows.all()}


async def add_online_match(
    session: AsyncSession, user_id: UUID, callsign: str, *, delta: int, score: int, won: bool
) -> int:
    """Atomic upsert of one ranked result; the rating never drops below the floor. Returns the new rating."""
    statement = insert(OnlineRating).values(
        user_id=user_id,
        callsign=callsign,
        rating_points=max(RATING_FLOOR, START_RATING + delta),
        total_online_score=score,
        wins=1 if won else 0,
        matches_played=1,
    )
    excluded = statement.excluded
    result = await session.execute(
        statement.on_conflict_do_update(
            index_elements=[OnlineRating.user_id],
            set_={
                'callsign': excluded.callsign,
                'rating_points': func.greatest(RATING_FLOOR, OnlineRating.rating_points + delta),
                'total_online_score': OnlineRating.total_online_score + excluded.total_online_score,
                'wins': OnlineRating.wins + excluded.wins,
                'matches_played': OnlineRating.matches_played + 1,
                'updated_at': func.now(),
            },
        ).returning(OnlineRating.rating_points)
    )
    return int(result.scalar_one())


async def insert_ranked_match(session: AsyncSession, battle: RankedBattle) -> UUID | None:
    """Return the new match ID or None if this room and seed have already settled."""
    statement = (
        insert(TeamMatch)
        .values(
            room_code=battle.room_code,
            seed=battle.seed,
            format=battle.format,
            world=battle.mode,
            host_user_id=battle.host_user_id,
            winner_team_id=DRAW_TEAM_ID if battle.winner_team_id is None else battle.winner_team_id,
            winner_team_name=battle.winner_team_name,
            team_count=2,
            player_count=len(battle.seats),
            top_team_score=battle.top_team_score,
        )
        .on_conflict_do_nothing(index_elements=[TeamMatch.room_code, TeamMatch.seed])
        .returning(TeamMatch.id)
    )
    match_id: UUID | None = (await session.execute(statement)).scalar_one_or_none()
    return match_id


def add_match_participant(session: AsyncSession, match_id: UUID, seat: SettledSeat) -> None:
    session.add(
        TeamMatchParticipant(
            match_id=match_id,
            user_id=seat.user_id,
            team_id=seat.team_id,
            callsign=seat.callsign,
            score=seat.score,
            rating_delta=seat.rating_delta,
            rating_after=seat.rating_after,
        )
    )


async def get_ranked_match(session: AsyncSession, room_code: str, seed: int) -> TeamMatch:
    statement = select(TeamMatch).where(
        TeamMatch.room_code == room_code,
        TeamMatch.seed == seed,
        TeamMatch.format.is_not(None),
    )
    return (await session.execute(statement)).scalar_one()


async def list_match_participants(session: AsyncSession, match_id: UUID) -> Sequence[TeamMatchParticipant]:
    statement = (
        select(TeamMatchParticipant)
        .where(TeamMatchParticipant.match_id == match_id)
        .order_by(TeamMatchParticipant.user_id)
    )
    return (await session.scalars(statement)).all()


async def has_ranked_participant(session: AsyncSession, room_code: str, seed: int, user_id: UUID) -> bool:
    statement = (
        select(TeamMatchParticipant.user_id)
        .join(TeamMatch, TeamMatch.id == TeamMatchParticipant.match_id)
        .where(
            TeamMatch.room_code == room_code,
            TeamMatch.seed == seed,
            TeamMatch.format.is_not(None),
            TeamMatchParticipant.user_id == user_id,
        )
    )
    return await session.scalar(statement) is not None
