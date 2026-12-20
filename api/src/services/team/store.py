"""In-memory battle store: rooms, one FIFO queue per format and one presence entry per account.

Process-local by design: nothing here survives an API restart. Committed results live in Postgres.
Each app owns one `Store` through its `Hub`, so tests start from an empty store.
"""

import asyncio
from collections import deque
from dataclasses import dataclass, field
from typing import Literal

from src.core import team as c
from src.services.team.domain import BattleError, Match, QueueEntry


@dataclass
class Room:
    match: Match
    # Bounded room work: 'phase', 'settlement' and 'grace:<user id>'. Cancelled on terminal transitions.
    tasks: dict[str, asyncio.Task[None]] = field(default_factory=dict)
    # The phase sequence the 'phase' timer was armed for, so re-arming an unchanged phase is a no-op.
    armed_seq: int = -1


@dataclass(frozen=True)
class Presence:
    """Where an account is right now: queued for a format, or seated in a room. Never both."""

    kind: Literal['queue', 'room']
    key: str  # the format for a queue, the room code for a room


@dataclass
class Store:
    rooms: dict[str, Room] = field(default_factory=dict)
    queues: dict[str, deque[QueueEntry]] = field(default_factory=dict)
    presence: dict[str, Presence] = field(default_factory=dict)

    def queue(self, format: str) -> deque[QueueEntry]:
        return self.queues.setdefault(format, deque())

    def match_for(self, user_id: str) -> Match:
        presence = self.presence.get(user_id)
        room = self.rooms.get(presence.key) if presence is not None and presence.kind == 'room' else None
        if room is None:
            raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
        return room.match

    def ensure_free(self, user_id: str) -> None:
        if user_id in self.presence:
            raise BattleError('busy', 'Ви вже в черзі або в кімнаті.')

    def ensure_capacity(self) -> None:
        if len(self.rooms) >= c.MAX_ROOMS:
            raise BattleError('rooms_full', 'Забагато активних кімнат. Спробуйте пізніше.')

    def register(self, match: Match) -> None:
        self.rooms[match.room_code] = Room(match=match)
        for seat in match.seats:
            self.presence[seat.user_id] = Presence('room', match.room_code)
