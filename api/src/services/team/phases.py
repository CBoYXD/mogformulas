"""How an expired phase changes the match. Scheduling and sleeping live outside the rules."""

from src.services.team import treasure
from src.services.team.domain import CancelReason, Match, Origin, Status
from src.services.team.rounds import decided, end_round, replay_at, replay_if_due, start_round
from src.services.team.settlement import begin_settlement, cancel
from src.services.team.store import Store


def room_match(store: Store, room_code: str) -> Match | None:
    room = store.rooms.get(room_code)
    return room.match if room is not None else None


def next_phase_deadline(match: Match) -> int | None:
    """When the current phase must advance on its own, or None when nothing is timed."""
    if match.status is Status.WAITING or match.status is Status.FAILED:
        return match.deadline_ms
    if match.status is Status.PLAYING and match.treasure is not None:
        return treasure.next_deadline(match.treasure)
    if match.status is Status.PLAYING and match.round is not None:
        current = match.round
        if current.revealed:
            return current.reveal_until_ms
        due = replay_at(match, current)
        return current.deadline_ms if due is None else min(due, current.deadline_ms)
    return None


def on_phase_timer(store: Store, room_code: str, seq: int, now: int) -> Match | None:
    """Advances the phase a timer was armed for. A timer from an earlier phase does nothing."""
    match = room_match(store, room_code)
    if match is None or match.phase_seq != seq:
        return None
    if match.status is Status.WAITING and match.deadline_ms is not None and now >= match.deadline_ms:
        reason = CancelReason.NOT_READY if match.origin is Origin.QUEUE else CancelReason.EXPIRED
        cancel(match, reason)
    elif match.status is Status.PLAYING and match.treasure is not None:
        if now >= treasure.next_deadline(match.treasure):
            if treasure.advance(match.treasure, match.questions, now):
                begin_settlement(match)
            else:
                match.phase_seq += 1
    elif match.status is Status.PLAYING and match.round is not None:
        current = match.round
        if not current.revealed:
            replay_if_due(match, current, now)
        if not current.revealed and now >= current.deadline_ms:
            end_round(match, now)
        elif current.revealed and current.reveal_until_ms is not None and now >= current.reveal_until_ms:
            if current.index + 1 < len(match.questions) and not decided(match):
                start_round(match, current.index + 1, now)
            else:
                begin_settlement(match)
    elif match.status is Status.FAILED and match.deadline_ms is not None and now >= match.deadline_ms:
        cancel(match, CancelReason.SETTLE_EXPIRED)
    return match
