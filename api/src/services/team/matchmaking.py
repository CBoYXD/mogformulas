"""FIFO groups per rule set. An enqueued player owns a single presence until matched or removed."""

from src.core import team as c
from src.services.team.domain import BattleError, Profile, QueueEntry
from src.services.team.store import Presence, Store


def _queue_key(format: str, mode: str, topic: str, difficulty: str) -> str:
    if mode == c.DEFAULT_MODE and topic == c.DEFAULT_TOPIC and difficulty == c.DEFAULT_DIFFICULTY:
        return format
    return f'{format}:{mode}:{topic}:{difficulty}'


def enqueue(
    store: Store,
    profile: Profile,
    format: str,
    now: int,
    mode: str = c.DEFAULT_MODE,
    topic: str = c.DEFAULT_TOPIC,
    difficulty: str = c.DEFAULT_DIFFICULTY,
) -> list[Profile] | None:
    """Enqueue for a stranger match. Returns the group once a full FIFO group has formed."""
    key = _queue_key(format, mode, topic, difficulty)
    queue = store.queue(key)
    seats_needed = c.FORMAT_SEATS[format]
    # An expired entry may still be waiting for its timer on a busy event loop. Leave it
    # for the timer to remove and notify, but never reserve a seat for it after its deadline.
    eligible = [entry for entry in queue if entry.expires_ms > now]
    if len(eligible) + 1 < seats_needed:
        if len(queue) >= c.MAX_QUEUE_LENGTH:
            raise BattleError('queue_full', 'Черга переповнена. Спробуйте пізніше.')
        queue.append(
            QueueEntry(
                profile, format, now, now + c.QUEUE_TTL_MS, mode=mode, topic=topic, difficulty=difficulty
            )
        )
        store.presence[profile.user_id] = Presence('queue', key)
        return None

    store.ensure_capacity()
    # FIFO: the longest-waiting entries come first; the newcomer takes the last seat of the group.
    group = eligible[: seats_needed - 1]
    for entry in group:
        queue.remove(entry)
    return [*(entry.profile for entry in group), profile]


def queue_entry(store: Store, user_id: str) -> QueueEntry | None:
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'queue':
        return None
    return next((entry for entry in store.queue(presence.key) if entry.profile.user_id == user_id), None)


def queue_leave(store: Store, user_id: str) -> bool:
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'queue':
        return False
    queue = store.queue(presence.key)
    for entry in list(queue):
        if entry.profile.user_id == user_id:
            queue.remove(entry)
            break
    del store.presence[user_id]
    return True
