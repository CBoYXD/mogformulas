"""Bounded timers for one hub. A task may advance only its own phase or still-held seat."""

import asyncio
import logging
from collections.abc import Awaitable, Callable, Coroutine
from time import time

from src.core import team as c
from src.services.team.domain import Match, Status
from src.services.team.matchmaking import queue_leave
from src.services.team.phases import next_phase_deadline, on_phase_timer
from src.services.team.reconnection import on_grace_expired
from src.services.team.store import Room, Store

logger = logging.getLogger(__name__)


def now_ms() -> int:
    return int(time() * 1000)


async def _sleep_until(at_ms: int) -> None:
    """Sleeps until a wall-clock deadline; returns only after it has passed, even on early wakeups."""
    while (remaining := at_ms - now_ms()) > 0:  # noqa: ASYNC110 - wall-clock deadline, re-checked each pass
        await asyncio.sleep(remaining / 1000)


class Timers:
    def __init__(
        self,
        store: Store,
        advance: Callable[[Room, Match], Awaitable[None]],
        on_queue_expired: Callable[[str], Awaitable[None]],
    ) -> None:
        self.store = store
        self._advance = advance
        self._on_queue_expired = on_queue_expired
        self.queue_tasks: dict[str, asyncio.Task[None]] = {}
        self._running: set[asyncio.Task[None]] = set()
        self.closing = False

    def _spawn(self, alarm: Coroutine[object, object, None]) -> asyncio.Task[None]:
        task = asyncio.create_task(alarm)
        # Keep tasks tracked through publication, even after a timer removed its own key from the room.
        self._running.add(task)
        task.add_done_callback(self._completed)
        return task

    def _completed(self, task: asyncio.Task[None]) -> None:
        self._running.discard(task)
        if not task.cancelled() and (failure := task.exception()):
            logger.error('A battle timer failed', exc_info=failure)

    async def shutdown(self) -> None:
        self.closing = True
        pending = tuple(self._running)
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)
        self.queue_tasks.clear()

    @staticmethod
    def stop(room: Room) -> None:
        for key, task in room.tasks.items():
            if key != 'settlement' and task is not asyncio.current_task():
                task.cancel()
        room.tasks.clear()

    def arm(self, room: Room) -> None:
        """(Re)arms the phase timer for the room's current phase. Idempotent for an unchanged phase."""
        match = room.match
        if self.closing or self.store.rooms.get(match.room_code) is not room:
            return
        pending = room.tasks.get('phase')
        if pending is not None and pending is not asyncio.current_task():
            if room.armed_seq == match.phase_seq and not pending.done():
                return
            pending.cancel()
        room.tasks.pop('phase', None)
        room.armed_seq = match.phase_seq
        deadline = next_phase_deadline(match)
        if deadline is None or match.status is Status.SETTLING:
            return
        room.tasks['phase'] = self._spawn(self._phase_timer(match.room_code, match.phase_seq, deadline))

    async def _phase_timer(self, room_code: str, seq: int, at_ms: int) -> None:
        await _sleep_until(at_ms)
        room = self.store.rooms.get(room_code)
        if room is None or room.tasks.get('phase') is not asyncio.current_task():
            return
        match = on_phase_timer(self.store, room_code, seq, now_ms())
        if match is None:
            return  # a later phase took over; its own timer is already armed
        await self._advance(room, match)

    def arm_grace(self, room: Room, user_id: str) -> None:
        if self.closing:
            return
        key = f'grace:{user_id}'
        previous = room.tasks.pop(key, None)
        if previous is not None and previous is not asyncio.current_task():
            previous.cancel()
        room.tasks[key] = self._spawn(self._grace_timer(room.match.room_code, user_id))

    def cancel_grace(self, room_code: str, user_id: str) -> None:
        room = self.store.rooms.get(room_code)
        if room is None:
            return
        task = room.tasks.pop(f'grace:{user_id}', None)
        if task is not None and task is not asyncio.current_task():
            task.cancel()

    async def _grace_timer(self, room_code: str, user_id: str) -> None:
        await asyncio.sleep(c.RECONNECT_GRACE_MS / 1000)
        room = self.store.rooms.get(room_code)
        if room is None or room.tasks.get(f'grace:{user_id}') is not asyncio.current_task():
            return
        room.tasks.pop(f'grace:{user_id}')
        match = on_grace_expired(self.store, room_code, user_id)
        # A settling match is owned by its settlement write; a late grace expiry must not start a second one.
        if match is not None and match.status is not Status.SETTLING:
            await self._advance(room, match)

    def arm_queue_expiry(self, user_id: str, expires_at: int) -> None:
        if self.closing:
            return
        self.drop_queue_task(user_id)
        self.queue_tasks[user_id] = self._spawn(self._queue_expiry(user_id, expires_at))

    def drop_queue_task(self, user_id: str) -> None:
        task = self.queue_tasks.pop(user_id, None)
        if task is not None and task is not asyncio.current_task():
            task.cancel()

    async def _queue_expiry(self, user_id: str, expires_at: int) -> None:
        await _sleep_until(expires_at)
        if self.queue_tasks.get(user_id) is not asyncio.current_task():
            return
        self.queue_tasks.pop(user_id)
        if queue_leave(self.store, user_id):
            await self._on_queue_expired(user_id)
