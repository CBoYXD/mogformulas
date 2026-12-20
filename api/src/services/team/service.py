"""Synchronous battle commands. The hub is the sole owner of a store and supplies every timestamp.

Matchmaking and invitations use one creation path so room capacity, decks and presence cannot diverge.
The remaining commands are exported from the rules that own each transition.
"""

import secrets

from src.core import team as c
from src.services.team import options, treasure
from src.services.team.domain import BattleError, Match, Origin, PracticePlan, Profile, Status, tier_for
from src.services.team.matchmaking import enqueue, queue_entry, queue_leave
from src.services.team.phases import next_phase_deadline, on_phase_timer
from src.services.team.questions import Question, pick_questions
from src.services.team.reconnection import disconnect, on_grace_expired, reconnect
from src.services.team.rooms import join_room, leave, make_seat, set_ready, switch_team
from src.services.team.rounds import answer, collect_loot, round_bonus, start_match, use_hint
from src.services.team.settlement import (
    begin_settlement,
    mark_failed,
    mark_settled,
    release,
    retry_settlement,
    winner_of,
)
from src.services.team.store import Store

__all__ = [
    'BattleError',
    'answer',
    'begin_settlement',
    'collect_loot',
    'create_room',
    'disconnect',
    'join_room',
    'leave',
    'mark_failed',
    'mark_settled',
    'next_phase_deadline',
    'on_grace_expired',
    'on_phase_timer',
    'queue_entry',
    'queue_join',
    'queue_leave',
    'reconnect',
    'release',
    'retry_settlement',
    'round_bonus',
    'set_ready',
    'start_match',
    'switch_team',
    'tier_for',
    'use_hint',
    'winner_of',
]


def new_room_code(store: Store) -> str:
    while True:
        code = ''.join(secrets.choice(c.ROOM_CODE_ALPHABET) for _ in range(c.ROOM_CODE_LENGTH))
        if code not in store.rooms:
            return code


def new_seed() -> int:
    return secrets.randbelow(c.MAX_SEED) + 1


def _deck(seed: int, format: str, mode: str, topic: str, difficulty: str) -> tuple[Question, ...]:
    if treasure.enabled(format, mode):
        return treasure.deck(topic, difficulty)
    return pick_questions(seed, c.ROUND_LIMITS[format], topic=topic, difficulty=difficulty)


def _validate(store: Store, profile: Profile, format: str, mode: str, topic: str, difficulty: str) -> None:
    options.match_format(format)
    options.mode(mode)
    options.topic(topic)
    options.difficulty(difficulty)
    store.ensure_free(profile.user_id)


def _open_room(
    store: Store,
    group: list[Profile],
    origin: Origin,
    format: str,
    now: int,
    mode: str,
    topic: str,
    difficulty: str,
    plan: PracticePlan | None = None,
) -> Match:
    seed = new_seed()
    ttl = c.MATCH_READY_TTL_MS if origin is Origin.QUEUE else c.FRIEND_ROOM_TTL_MS
    match = Match(
        room_code=new_room_code(store),
        seed=seed,
        format=format,
        mode=mode,
        topic=topic,
        difficulty=difficulty,
        origin=origin,
        host_id=group[0].user_id if origin is Origin.FRIEND else None,
        status=Status.WAITING,
        seats=[make_seat(profile, c.TEAM_IDS[index % 2]) for index, profile in enumerate(group)],
        questions=plan.questions if plan else _deck(seed, format, mode, topic, difficulty),
        practice=plan.practice if plan else None,
        created_ms=now,
        deadline_ms=now + ttl,
    )
    store.register(match)
    if plan and plan.ghost:
        # Install the synthetic seat only after real-player presence has been registered.
        match.seats.append(make_seat(plan.ghost, c.TEAM_IDS[1]))
        for seat in match.seats:
            seat.ready = True
        start_match(match, now)
    return match


def queue_join(
    store: Store,
    profile: Profile,
    format: str,
    now: int,
    mode: str = c.DEFAULT_MODE,
    topic: str = c.DEFAULT_TOPIC,
    difficulty: str = c.DEFAULT_DIFFICULTY,
) -> Match | None:
    """Enqueue for a stranger match. Returns the new match once a full FIFO group has formed."""
    _validate(store, profile, format, mode, topic, difficulty)
    group = enqueue(store, profile, format, now, mode, topic, difficulty)
    if group is None:
        return None
    return _open_room(store, group, Origin.QUEUE, format, now, mode, topic, difficulty)


def create_room(
    store: Store,
    profile: Profile,
    format: str,
    now: int,
    mode: str = c.DEFAULT_MODE,
    topic: str = c.DEFAULT_TOPIC,
    difficulty: str = c.DEFAULT_DIFFICULTY,
    plan: PracticePlan | None = None,
) -> Match:
    """A friend room: the creator takes the first seat, and others join with the room code."""
    _validate(store, profile, format, mode, topic, difficulty)
    store.ensure_capacity()
    if plan and (format != c.FORMAT_DUEL or mode != 'classic' or topic != plan.topic):
        raise BattleError('bad_settings', 'Тренування доступне лише у звичайній дуелі.')
    return _open_room(store, [profile], Origin.FRIEND, format, now, mode, topic, difficulty, plan)
