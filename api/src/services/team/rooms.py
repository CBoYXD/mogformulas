"""Seat assignment, friend invitations, waiting-room rules and voluntary departure."""

from src.core import team as c
from src.services.team.domain import BattleError, CancelReason, Match, Origin, Profile, Seat, Status
from src.services.team.matchmaking import queue_leave
from src.services.team.rounds import start_match
from src.services.team.settlement import cancel
from src.services.team.store import Presence, Store


def make_seat(profile: Profile, team_id: str) -> Seat:
    return Seat(
        user_id=profile.user_id,
        callsign=profile.callsign,
        team_id=team_id,
        tier_key=profile.tier_key,
        tier_name=profile.tier_name,
        rating_points=profile.rating_points,
    )


def _least_crowded_team(match: Match) -> str:
    """Team with the fewest seats; ties go to the earlier team."""
    return min(c.TEAM_IDS, key=match.team_size)


def join_room(store: Store, profile: Profile, room_code: str, now: int) -> Match:
    store.ensure_free(profile.user_id)
    room = store.rooms.get(room_code)
    if room is None:
        raise BattleError('not_found', 'Кімнату з таким кодом не знайдено.')
    match = room.match
    if match.origin is not Origin.FRIEND:
        raise BattleError('not_joinable', 'Ця кімната недоступна для входу за кодом.')
    if match.invited_id and match.invited_id != profile.user_id:
        raise BattleError('not_joinable', 'Цю кімнату створено для іншого гравця.')
    _ensure_waiting(match, now)
    if len(match.seats) >= c.FORMAT_SEATS[match.format]:
        raise BattleError('room_full', 'Кімната вже заповнена.')
    match.seats.append(make_seat(profile, _least_crowded_team(match)))
    store.presence[profile.user_id] = Presence('room', match.room_code)
    return match


def _ensure_waiting(match: Match, now: int) -> None:
    if match.status is not Status.WAITING:
        raise BattleError('not_waiting', 'Матч у цій кімнаті вже розпочато або завершено.')
    if match.expired(now):
        raise BattleError('expired', 'Час очікування в кімнаті минув.')


def set_ready(store: Store, user_id: str, ready: bool, now: int) -> Match:
    """Sets a seat's readiness; starts the match when the roster and readiness rules hold."""
    match = store.match_for(user_id)
    _ensure_waiting(match, now)
    seat = match.seat_of(user_id)
    assert seat is not None  # presence and seats are kept in step
    seat.ready = ready
    start_if_ready(match, now)
    return match


def switch_team(store: Store, user_id: str, team_id: str) -> Match:
    store.match_for(user_id)
    raise BattleError('not_supported', 'Зміна команди недоступна у дуелі 1 на 1.')


def _can_start(match: Match) -> bool:
    if match.status is not Status.WAITING:
        return False
    per_team = c.FORMAT_SEATS[match.format] // 2
    if len(match.seats) != per_team * 2:
        return False
    if any(match.team_size(team_id) != per_team for team_id in c.TEAM_IDS):
        return False
    return all(seat.ready and seat.connected for seat in match.seats)


def start_if_ready(match: Match, now: int) -> bool:
    """Starts the match when the roster and readiness rules hold. Returns whether it started."""
    if match.expired(now) or not _can_start(match):
        return False
    start_match(match, now)
    return True


def leave(store: Store, user_id: str, now: int) -> Match | None:
    """A voluntary leave. Waiting rooms drop the seat; a running or failed match is cancelled, unrated."""
    presence = store.presence.get(user_id)
    if presence is None:
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    if presence.kind == 'queue':
        queue_leave(store, user_id)
        return None
    match = store.match_for(user_id)
    if match.terminal:
        store.presence.pop(user_id, None)  # the room is already closing; only this seat's presence remains
        return None  # No transition to publish. Leave the original final broadcast in charge.
    if match.status is Status.SETTLING or (
        match.status is Status.PLAYING and match.treasure and now >= match.treasure.deadline_ms
    ):
        # A late leave must not cancel an expired duel while its timer is waiting for the event loop.
        raise BattleError('settling', 'Результат зберігається. Зачекайте.')
    if match.status is Status.WAITING and match.origin is Origin.FRIEND:
        remove_seat(store, match, user_id)
        if not match.seats:
            cancel(match, CancelReason.PLAYER_LEFT)  # an empty room has no one left to wait for
        return match
    cancel(match, CancelReason.PLAYER_LEFT)
    return match


def remove_seat(store: Store, match: Match, user_id: str) -> None:
    match.seats = [seat for seat in match.seats if seat.user_id != user_id]
    store.presence.pop(user_id, None)
    if match.host_id == user_id and match.seats:
        if match.invited_id:
            cancel(match, CancelReason.PLAYER_LEFT)
        else:
            match.host_id = match.seats[0].user_id
