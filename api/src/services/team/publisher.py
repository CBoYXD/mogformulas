"""Per-seat publication. No socket may see another player's private hint, pick or replay data."""

import asyncio
import logging
from collections.abc import Callable, Mapping
from typing import Literal, Protocol

from src.core import team as c
from src.schemas.ratings import SettledBattle
from src.schemas.team import BattleView, QueueView
from src.services.team.domain import Match, QueueEntry
from src.services.team.matchmaking import queue_entry
from src.services.team.store import Store
from src.services.team.views import battle_view, lost_battle_view, queue_view, stored_battle_view

logger = logging.getLogger(__name__)


type DisconnectReason = Literal['retry', 'replaced']


class Connection(Protocol):
    user_id: str | None

    async def welcome(self, callsign: str) -> None: ...
    async def battle(self, view: BattleView | None) -> None: ...
    async def queue(self, view: QueueView | None, *, expired: bool = False) -> None: ...
    async def error(self, code: str, message: str) -> None: ...
    async def disconnect(self, reason: DisconnectReason) -> None: ...


class Publisher:
    def __init__(self, connections: Mapping[str, Connection], now: Callable[[], int]) -> None:
        self.connections = connections
        self.now = now

    async def personal(self, conn: Connection, match: Match, uid: str) -> None:
        view = battle_view(match, uid, self.now())
        await conn.battle(view)

    async def broadcast(self, match: Match, skip: str | None = None) -> None:
        # Snapshot all seats at one logical instant. Waiting on the first socket before
        # rendering the second could turn a pending-answer update into two reveals.
        now = self.now()
        deliveries = [
            (conn, battle_view(match, seat.user_id, now))
            for seat in match.seats
            if seat.user_id != skip and (conn := self.connections.get(seat.user_id)) is not None
        ]
        async with asyncio.TaskGroup() as outgoing:
            for conn, view in deliveries:
                # Join each socket's FIFO send lock before another command can publish.
                outgoing.create_task(self._deliver(conn, view), eager_start=True)

    @staticmethod
    async def _deliver(conn: Connection, view: BattleView) -> None:
        try:
            async with asyncio.timeout(c.PUBLISH_TIMEOUT_MS / 1000):
                await conn.battle(view)
        except Exception:
            # A failed transport must not cancel other sends or stop the settlement.
            logger.exception('Could not publish room %s to a peer', view.room_code)

    @staticmethod
    async def clear(conn: Connection) -> None:
        await conn.battle(None)
        await conn.queue(None)

    @staticmethod
    async def waiting(conn: Connection, entry: QueueEntry, now: int) -> None:
        view = queue_view(entry.format, entry.mode, entry.topic, entry.difficulty, entry.expires_ms, now)
        await conn.queue(view)

    async def queue_expired(self, uid: str) -> None:
        conn = self.connections.get(uid)
        if conn is not None:
            await conn.queue(None, expired=True)

    async def current(self, conn: Connection, store: Store, uid: str) -> None:
        presence = store.presence.get(uid)
        if presence is None:
            await self.clear(conn)
        elif presence.kind == 'queue':
            if entry := queue_entry(store, uid):
                await self.waiting(conn, entry, self.now())
        elif room := store.rooms.get(presence.key):
            await self.personal(conn, room.match, uid)

    async def restored(
        self, conn: Connection, uid: str, code: str, seed: int, settled: SettledBattle | None
    ) -> None:
        view = (
            stored_battle_view(settled, code, seed, settled.format, uid, self.now())
            if settled is not None
            else lost_battle_view(code, seed, self.now())
        )
        await conn.battle(view)
