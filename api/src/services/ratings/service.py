from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core.ratings import (
    DRAW_TEAM_ID,
    MAX_ANSWERED,
    MAX_SESSION_SCORE,
    MAX_STREAK,
    START_RATING,
)
from src.crud import ratings as repo
from src.crud.competition import archive
from src.models.users import User
from src.schemas.ratings import OfflineResult, OfflineStats, RankedBattle, SettledBattle, SettledSeat
from src.services.ratings.elo import calculate_elo_delta


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(value, high))


async def record_offline_session(session: AsyncSession, user: User, result: OfflineResult) -> OfflineStats:
    answered = clamp(result.answered_count, 0, MAX_ANSWERED)
    row = await repo.add_offline_session(
        session,
        user.id,
        user.callsign,
        score=clamp(result.session_score, 0, MAX_SESSION_SCORE),
        correct=clamp(result.correct_count, 0, answered),
        answered=answered,
        streak=clamp(result.best_streak, 0, MAX_STREAK),
    )
    await session.commit()
    return OfflineStats.model_validate(row, from_attributes=True)


async def record_ranked_match(
    sessionmaker: async_sessionmaker[AsyncSession], battle: RankedBattle
) -> SettledBattle:
    """Commits a finished battle, its participants and its archive. Only ranked seats update Elo.

    Everything happens in one transaction. A settlement of the same room code and seed is a no-op that returns
    the stored outcome, so retries and near-simultaneous settlements write each participant exactly once.
    Any failure rolls the whole transaction back: no match row and no rating change.
    """
    async with sessionmaker() as session, session.begin():
        inserted = await repo.insert_ranked_match(session, battle)
        if inserted is None:
            stored = await _load_settled(session, battle.room_code, battle.seed)
            # A reused room code and seed only authorize a retry of the same roster.
            previous = {(seat.user_id, seat.team_id) for seat in stored.seats}
            current = {(seat.user_id, seat.team_id) for seat in battle.seats}
            if stored.format != battle.format or previous != current:
                raise ValueError('Battle identifier belongs to a different match')
            return stored

        if battle.metadata and battle.metadata.practice:
            settled = await _practice_outcome(session, battle)
        else:
            settled = await _apply_ratings(session, battle)
        for seat in settled:
            repo.add_match_participant(session, inserted, seat)
        if battle.metadata:
            await archive.write(session, inserted, battle.metadata, battle.seats)
        return SettledBattle(
            created=True,
            format=battle.format,
            winner_team_id=battle.winner_team_id,
            seats=tuple(settled),
            mode=battle.mode,
            metadata=battle.metadata if battle.metadata and battle.metadata.practice else None,
        )


async def _practice_outcome(session: AsyncSession, battle: RankedBattle) -> list[SettledSeat]:
    """Practice appears in the pair's history, without inserting or touching an Elo row."""
    before = await archive.current_points(session, [seat.user_id for seat in battle.seats])
    return [
        SettledSeat(
            seat.user_id, seat.callsign, seat.team_id, seat.score, 0, before.get(seat.user_id, START_RATING)
        )
        for seat in battle.seats
    ]


async def _apply_ratings(session: AsyncSession, battle: RankedBattle) -> list[SettledSeat]:
    draw = battle.winner_team_id is None
    seats = sorted(battle.seats, key=lambda seat: seat.user_id)
    before = await repo.lock_online_rows(session, [(seat.user_id, seat.callsign) for seat in seats])
    team_ratings: dict[str, list[int]] = {}
    for seat in seats:
        team_ratings.setdefault(seat.team_id, []).append(before[seat.user_id][0])
    team_avg = {tid: sum(vals) / len(vals) for tid, vals in team_ratings.items() if vals}

    settled: list[SettledSeat] = []
    for seat in seats:
        player_rating, matches_played = before[seat.user_id]
        opp_ratings = [avg for tid, avg in team_avg.items() if tid != seat.team_id]
        opp_avg = sum(opp_ratings) / len(opp_ratings) if opp_ratings else float(player_rating)
        won = not draw and seat.team_id == battle.winner_team_id
        actual_score = 0.5 if draw else 1.0 if won else 0.0
        delta = calculate_elo_delta(
            player_rating,
            opp_avg,
            actual_score,
            matches_played=matches_played,
            topic=battle.topic,
            difficulty=battle.difficulty,
        )
        after = await repo.add_online_match(
            session, seat.user_id, seat.callsign, delta=delta, score=seat.score, won=won
        )
        # The starting rating is 1000 for accounts without a row; the rating floor is already in `after`.
        change = after - player_rating
        outcome = SettledSeat(seat.user_id, seat.callsign, seat.team_id, seat.score, change, after)
        settled.append(outcome)
    return settled


async def _load_settled(session: AsyncSession, room_code: str, seed: int) -> SettledBattle:
    match = await repo.get_ranked_match(session, room_code, seed)
    rows = await repo.list_match_participants(session, match.id)
    seats = tuple(
        SettledSeat(
            user_id=row.user_id,
            callsign=row.callsign or '',
            team_id=row.team_id or '',
            score=row.score or 0,
            rating_delta=row.rating_delta or 0,
            rating_after=row.rating_after or 0,
        )
        for row in rows
    )
    winner = None if match.winner_team_id == DRAW_TEAM_ID else match.winner_team_id
    return SettledBattle(
        created=False,
        metadata=await archive.practice_details(session, match.id),
        format=match.format,
        winner_team_id=winner,
        seats=seats,
        mode='treasure' if match.format == 'duel' and match.world == 'treasure' else None,
    )


async def load_settled_battle(
    sessionmaker: async_sessionmaker[AsyncSession], room_code: str, seed: int, user_id: UUID
) -> SettledBattle | None:
    """A committed battle the account took part in, or None (also for unknown or foreign matches)."""
    async with sessionmaker() as session:
        if not await repo.has_ranked_participant(session, room_code, seed, user_id):
            return None
        return await _load_settled(session, room_code, seed)
