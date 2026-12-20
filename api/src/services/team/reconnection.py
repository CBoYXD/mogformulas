"""A disconnect holds an existing seat. Expiry releases it only if the player is still absent."""

from src.services.team.domain import CancelReason, Match, Origin, Status
from src.services.team.matchmaking import queue_leave
from src.services.team.rooms import remove_seat, start_if_ready
from src.services.team.settlement import cancel
from src.services.team.store import Store


def _active_match(store: Store, code: str) -> Match | None:
    # The room stays addressable while its final frame drains. Only the caller
    # that entered the terminal state owns that publication and its cleanup.
    room = store.rooms.get(code)
    return room.match if room and not room.match.terminal else None


def disconnect(store: Store, user_id: str) -> Match | None:
    """A seated account lost its connection. The seat is held for the reconnect grace period."""
    presence = store.presence.get(user_id)
    if presence is None:
        return None
    if presence.kind == 'queue':
        queue_leave(store, user_id)
        return None
    match = _active_match(store, presence.key)
    if match is None:
        return None
    seat = match.seat_of(user_id)
    if seat is None or not seat.connected:
        return None
    if match.status is Status.WAITING and match.invited_id:
        # A waiting seat must confirm consent again after reconnecting. Running duels resume normally.
        seat.ready = False
    seat.connected = False
    return match


def reconnect(store: Store, user_id: str, now: int) -> Match | None:
    """Re-attaches a held seat. A waiting room whose last seat returns with everyone ready starts now."""
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'room':
        return None
    match = _active_match(store, presence.key)
    if match is None:
        return None
    seat = match.seat_of(user_id)
    if seat is None:
        return None
    seat.connected = True
    start_if_ready(match, now)
    return match


def on_grace_expired(store: Store, room_code: str, user_id: str) -> Match | None:
    """Grace ran out. A still-disconnected seat leaves a waiting room, or cancels a running match."""
    match = _active_match(store, room_code)
    if match is None:
        return None
    seat = match.seat_of(user_id)
    if seat is None or seat.connected:
        return match  # reconnected in time: nothing to do
    if match.status is Status.WAITING:
        if match.origin is Origin.QUEUE:
            cancel(match, CancelReason.DISCONNECTED)
        else:
            remove_seat(store, match, user_id)
            if not match.seats:
                cancel(match, CancelReason.PLAYER_LEFT)
        return match
    if match.status is Status.PLAYING:
        cancel(match, CancelReason.DISCONNECTED)
    return match
