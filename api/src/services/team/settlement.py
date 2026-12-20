"""Terminal states and the translation between live seats and one immutable settlement."""

from uuid import UUID

from src.core import team as c
from src.core.ratings import DRAW_TEAM_NAME
from src.schemas.ratings import DuelMetadata, RankedBattle, RankedSeat, RecordedPrompt, SettledBattle
from src.services.team.domain import BattleError, CancelReason, Match, Result, SeatResult, Status
from src.services.team.rounds import round_ms
from src.services.team.store import Room, Store


def cancel(match: Match, reason: CancelReason) -> None:
    """Terminal and unrated. Presence is released by `release` after the final broadcast."""
    match.status = Status.CANCELLED
    match.cancel_reason = reason.value
    match.deadline_ms = None
    match.phase_seq += 1


def begin_settlement(match: Match) -> None:
    """Final scores are fixed; the database write starts now. Commands are rejected until it settles."""
    match.status = Status.SETTLING
    match.deadline_ms = None
    match.phase_seq += 1


def retry_settlement(store: Store, user_id: str, now: int) -> Match:
    match = store.match_for(user_id)
    if match.status is not Status.FAILED:
        raise BattleError('not_failed', 'Повторити збереження можна лише після помилки.')
    if match.expired(now):
        raise BattleError('expired', 'Час для повторного збереження минув.')
    begin_settlement(match)
    return match


def mark_settled(match: Match, seats: list[SeatResult], winner_team_id: str | None) -> None:
    match.result = Result(
        winner_team_id=winner_team_id,
        team_scores={team_id: match.team_score(team_id) for team_id in c.TEAM_IDS},
        seats=tuple(seats),
    )
    match.status = Status.FINISHED
    match.deadline_ms = None
    match.phase_seq += 1


def mark_failed(match: Match, now: int) -> None:
    match.status = Status.FAILED
    match.deadline_ms = now + c.FAILED_TTL_MS
    match.phase_seq += 1


def winner_of(match: Match) -> str | None:
    """Team with the highest total; None for a draw."""
    totals = {team_id: match.team_score(team_id) for team_id in c.TEAM_IDS}
    best = max(totals.values())
    leaders = [team_id for team_id, total in totals.items() if total == best]
    return leaders[0] if len(leaders) == 1 else None


def release(store: Store, match: Match) -> Room | None:
    """Drops a terminal room and the presence of its seats. Returns the removed room for final cleanup."""
    room = store.rooms.get(match.room_code)
    if room is None or room.match is not match:
        return None
    del store.rooms[match.room_code]
    for seat in match.seats:
        presence = store.presence.get(seat.user_id)
        if presence is not None and presence.kind == 'room' and presence.key == match.room_code:
            del store.presence[seat.user_id]
    return room


def finish_replay(match: Match) -> None:
    """A solo replay has no second signed-in participant, no match row and no rating effect."""
    seats = [SeatResult(s.user_id, s.team_id, s.score, 0, s.rating_points) for s in match.seats]
    mark_settled(match, seats, winner_of(match))


def _metadata(match: Match) -> DuelMetadata:
    practice = match.practice
    prompts: tuple[RecordedPrompt, ...] = ()
    if not practice and match.format == c.FORMAT_DUEL and match.mode == 'classic':
        # The two seats saw the same prompts. Persist the deck once, never the opponent's picks.
        prompts = tuple(
            RecordedPrompt(
                stem=row.stem,
                options=row.choices,
                correct=row.choices.index(row.expected),
                topic=row.topic,
                formula_id=row.formula_id,
            )
            for row in match.reviews.get(match.seats[0].user_id, [])
        )
    return DuelMetadata(
        mode=match.mode,
        topic=match.topic,
        seconds=(c.TREASURE_MS if match.treasure else round_ms(match)) // 1000,
        practice=practice.kind if practice else None,
        formula_ids=practice.formula_ids if practice else (),
        prompts=prompts,
    )


def ranked_battle(match: Match) -> RankedBattle:
    winner = winner_of(match)
    team_names = {team_id: name for team_id, name, _, _ in c.TEAM_PRESETS}
    return RankedBattle(
        metadata=_metadata(match),
        room_code=match.room_code,
        seed=match.seed,
        format=match.format,
        host_user_id=UUID(match.host_id) if match.host_id is not None else None,
        winner_team_id=winner,
        winner_team_name=team_names[winner] if winner is not None else DRAW_TEAM_NAME,
        top_team_score=max(match.team_score(team_id) for team_id in c.TEAM_IDS),
        seats=tuple(
            RankedSeat(
                user_id=UUID(seat.user_id),
                callsign=seat.callsign,
                team_id=seat.team_id,
                score=seat.score,
                reviews=tuple(match.reviews.get(seat.user_id, ())),
            )
            for seat in match.seats
        ),
        topic=match.topic,
        difficulty=match.difficulty,
        mode='treasure' if match.treasure is not None else None,
    )


def seat_results(settled: SettledBattle) -> list[SeatResult]:
    return [
        SeatResult(
            user_id=str(seat.user_id),
            team_id=seat.team_id,
            score=seat.score,
            rating_delta=seat.rating_delta,
            rating_after=seat.rating_after,
        )
        for seat in settled.seats
    ]
