"""A closed or reassigned connection cannot take a seat from a different room."""

from src.services.team import service
from src.services.team.domain import CancelReason, Profile, Status
from src.services.team.store import Store

HOST = Profile.for_player('a', 'Квадрат', 1100)
OTHER = Profile.for_player('b', 'Куб', 1200)


def test_duplicate_disconnects_and_a_late_grace_expiry_leave_the_next_match_alone() -> None:
    store = Store()
    assert service.disconnect(store, HOST.user_id) is None
    original = service.create_room(store, HOST, 'duel', 10)
    assert service.disconnect(store, HOST.user_id) is original
    assert service.disconnect(store, HOST.user_id) is None
    service.on_grace_expired(store, original.room_code, HOST.user_id)
    assert original.status == Status.CANCELLED and original.cancel_reason == CancelReason.PLAYER_LEFT
    assert not original.seats and not store.presence
    assert service.release(store, original)
    assert not store.rooms
    assert service.queue_join(store, HOST, 'duel', 50) is None
    assert service.reconnect(store, HOST.user_id, 51) is None
    assert service.queue_entry(store, HOST.user_id).joined_ms == 50
    active = service.queue_join(store, OTHER, 'duel', 52)
    assert active and active.status == Status.WAITING
    assert service.on_grace_expired(store, original.room_code, HOST.user_id) in (None, active)
    assert store.match_for(HOST.user_id) is active
    assert active.status == Status.WAITING and active.seat_of(HOST.user_id).connected


def test_losing_one_queued_seat_cancels_both_and_releases_their_presence() -> None:
    store = Store()
    assert service.queue_join(store, HOST, 'duel', 10) is None
    match = service.queue_join(store, OTHER, 'duel', 20)
    assert match and not service.queue_entry(store, HOST.user_id)
    service.set_ready(store, HOST.user_id, True, 21)
    service.disconnect(store, OTHER.user_id)
    service.on_grace_expired(store, match.room_code, OTHER.user_id)
    assert match.status == Status.CANCELLED and match.cancel_reason == CancelReason.DISCONNECTED
    assert match.result is None and service.release(store, match)
    assert not store.rooms and not store.presence
    assert service.reconnect(store, OTHER.user_id, 100) is None
    assert service.queue_join(store, OTHER, 'duel', 101) is None


def test_leaving_the_queue_does_not_hold_a_seat_or_start_a_match_for_the_next_arrival() -> None:
    store = Store()
    assert service.queue_join(store, HOST, 'duel', 10) is None
    assert service.leave(store, HOST.user_id, 11) is None
    assert service.queue_entry(store, HOST.user_id) is None
    assert service.queue_join(store, OTHER, 'duel', 12) is None
    assert not store.rooms and list(store.presence) == [OTHER.user_id]
