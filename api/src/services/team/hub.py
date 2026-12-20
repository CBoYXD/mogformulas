"""Single owner of live rooms, queues and connections.

Every rule transition is synchronous on the app event loop. Only database work and sending
frames yield control. Timers call back into the same hub to publish, settle or release a room.
"""

import asyncio
import logging
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.core.ratings import START_RATING
from src.crud.auth import get_battle_account
from src.schemas.team_commands import (
    CollectLoot,
    CreateRoom,
    Hello,
    JoinRoom,
    LeaveRoom,
    PlayGhost,
    QueueJoin,
    QueueLeave,
    Resume,
    RetrySettlement,
    SetReady,
    SubmitAnswer,
    SwitchTeam,
    UseHint,
)
from src.schemas.team_commands import (
    Command as CommandType,
)
from src.services.auth.service import hash_token
from src.services.competition import recordings
from src.services.competition import rooms as practice_rooms
from src.services.ratings.service import load_settled_battle, record_ranked_match
from src.services.team import service, settlement, timers
from src.services.team.domain import Match, Profile, Status
from src.services.team.publisher import Connection, Publisher
from src.services.team.store import Room, Store

logger = logging.getLogger(__name__)


class Hub:
    def __init__(self, sessionmaker: async_sessionmaker[AsyncSession], store: Store | None = None) -> None:
        self.sessionmaker = sessionmaker
        self.store = store or Store()
        # The latest live connection per account. A stale connection's close must not remove a newer one.
        self.connections: dict[str, Connection] = {}
        self.send = Publisher(self.connections, lambda: timers.now_ms())
        self.timers = timers.Timers(self.store, self._advance, self.send.queue_expired)

    @property
    def active_rooms(self) -> int:
        return len(self.store.rooms)

    def is_playing(self, uid: str) -> bool:
        presence = self.store.presence.get(uid)
        room = self.store.rooms.get(presence.key) if presence and presence.kind == 'room' else None
        return room is not None and room.match.status is Status.PLAYING

    async def shutdown(self) -> None:
        """Quiesce the app before database disposal. Pending writes keep their normal timeout."""
        self.connections.clear()
        writes = [
            room.tasks['settlement'] for room in self.store.rooms.values() if 'settlement' in room.tasks
        ]
        await self.timers.shutdown()
        for result in await asyncio.gather(*writes, return_exceptions=True):
            if isinstance(result, BaseException):
                logger.error('Settlement task stopped before shutdown', exc_info=result)
        self.store.rooms.clear()
        self.store.queues.clear()
        self.store.presence.clear()

    async def account(self, token: str | None) -> Profile | None:
        """The account of a live session token, or None. Expired and logged-out sessions yield None."""
        if not token:
            return None
        async with self.sessionmaker() as session:
            row = await get_battle_account(session, hash_token(token), datetime.now(UTC))
        if row is None:
            return None
        uid, callsign, points = row
        return Profile.for_player(str(uid), callsign, points if points is not None else START_RATING)

    async def hello(self, conn: Connection, account: Profile) -> None:
        if self.timers.closing:
            await conn.disconnect('retry')
            return
        previous = self.connections.get(account.user_id)
        if conn.user_id is not None and previous is not conn:
            return  # a repeated hello from an already superseded socket
        conn.user_id = account.user_id
        self.connections[account.user_id] = conn
        # The new socket is already visible to broadcasts. Queue its greeting before yielding
        # to I/O on the previous socket. The old connection cannot dispatch or release a seat.
        try:
            await self._welcome(conn, account)
        finally:
            if previous is not None and previous is not conn:
                await previous.disconnect('replaced')

    async def _welcome(self, conn: Connection, account: Profile) -> None:
        # Reattaching may start the match (the last seat back, everyone ready), so it runs before
        # the state is sent.
        match = service.reconnect(self.store, account.user_id, timers.now_ms())
        room = self._room(match) if match is not None else None
        if room is not None:
            self.timers.cancel_grace(room.match.room_code, account.user_id)
            self.timers.arm(room)
        # Greet first, then this seat's own state; the other seats hear that it is back.
        await conn.welcome(account.callsign)
        if self.connections.get(account.user_id) is not conn:
            return
        await self.send.current(conn, self.store, account.user_id)
        if (
            room is not None
            and not room.match.terminal
            and self.store.rooms.get(room.match.room_code) is room
            and self.connections.get(account.user_id) is conn
        ):
            await self.send.broadcast(room.match, skip=account.user_id)

    async def close(self, conn: Connection) -> None:
        user_id = conn.user_id
        if user_id is None or self.connections.get(user_id) is not conn:
            return  # never verified, or already replaced by a newer connection
        del self.connections[user_id]
        presence = self.store.presence.get(user_id)
        if presence is None:
            return
        if presence.kind == 'queue':
            self.timers.drop_queue_task(user_id)
            service.queue_leave(self.store, user_id)
            return
        match = service.disconnect(self.store, user_id)
        if match is None:
            return
        room = self.store.rooms.get(match.room_code)
        if room is not None:
            self.timers.arm_grace(room, user_id)
        await self.send.broadcast(match)

    async def handle(self, conn: Connection, account: Profile, command: CommandType) -> None:
        if self.timers.closing or self.connections.get(account.user_id) is not conn:
            return
        now = timers.now_ms()
        try:
            await self._dispatch(conn, account, command, now)
        except service.BattleError as error:
            await conn.error(error.code, error.message)
        except Exception:
            # Unexpected failures (e.g. a storage read) must not drop the socket or touch rating state.
            logger.exception('Battle command %s failed', type(command).__name__)
            await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')

    async def _dispatch(self, conn: Connection, account: Profile, command: CommandType, now: int) -> None:
        user_id = account.user_id
        match command:
            case QueueJoin(format=format, mode=mode, topic=topic, difficulty=difficulty):
                formed = service.queue_join(
                    self.store,
                    account,
                    format,
                    now,
                    mode=mode,
                    topic=topic,
                    difficulty=difficulty,
                )
                if formed is None:
                    entry = service.queue_entry(self.store, user_id)
                    assert entry is not None
                    self.timers.arm_queue_expiry(user_id, entry.expires_ms)
                    await self.send.waiting(conn, entry, now)
                    return
                for seat in formed.seats:
                    self.timers.drop_queue_task(seat.user_id)
                self.timers.arm(self._room(formed))
                await self.send.broadcast(formed)
            case QueueLeave():
                self.timers.drop_queue_task(user_id)
                service.queue_leave(self.store, user_id)
                await conn.queue(None)
            case CreateRoom(settings=None):
                match = service.create_room(
                    self.store,
                    account,
                    command.format,
                    now,
                    mode=command.mode,
                    topic=command.topic,
                    difficulty=command.difficulty,
                )
                self.timers.arm(self._room(match))
                await self.send.broadcast(match)
            case CreateRoom() | PlayGhost():
                await self._practice(conn, account, command)
            case JoinRoom(code=code):
                room = self.store.rooms.get(code)
                if room and room.match.invited_id:
                    await self._check_invitation(conn, user_id, room.match)
                    now = timers.now_ms()
                match = service.join_room(self.store, account, code, now)
                await self.send.broadcast(match)
            case SwitchTeam(team_id=team_id):
                match = service.switch_team(self.store, user_id, team_id)
                await self.send.broadcast(match)
            case SetReady(ready=ready):
                waiting = self.store.match_for(user_id)
                if ready and waiting.invited_id and waiting.status is Status.WAITING:
                    await self._check_invitation(conn, user_id, waiting)
                    now = timers.now_ms()
                match = service.set_ready(self.store, user_id, ready, now)
                self.timers.arm(self._room(match))
                await self.send.broadcast(match)
            case LeaveRoom():
                # Idempotent: a finished match already released its seats; the client still needs the clear.
                self.timers.drop_queue_task(user_id)
                if user_id in self.store.presence:
                    left = service.leave(self.store, user_id, now)
                    if left is not None:
                        # Advance first: the leaver's last frame is the empty view, not the closing one.
                        await self._advance(self._room(left), left)
                await self.send.clear(conn)
            case UseHint(round_id=round_id):
                match = service.use_hint(self.store, user_id, round_id, now)
                await self.send.personal(conn, match, user_id)
            case SubmitAnswer(round_id=round_id, choice_id=choice_id):
                match = self.store.match_for(user_id)
                service.answer(self.store, user_id, round_id, choice_id, now)
                self.timers.arm(self._room(match))
                if match.treasure:
                    await self.send.personal(conn, match, user_id)
                else:
                    await self.send.broadcast(match)
            case CollectLoot(wave_id=wave_id, drop_id=drop_id):
                match = service.collect_loot(self.store, user_id, wave_id, drop_id, now)
                await self.send.broadcast(match)
            case Resume(room_code=room_code, seed=seed):
                await self._resume(conn, user_id, room_code, seed)
            case RetrySettlement():
                match = service.retry_settlement(self.store, user_id, now)
                self._start_settlement(self._room(match), match)
            case Hello():
                pass  # hello is handled before dispatch; a repeated hello changes nothing here

    async def _check_invitation(self, conn: Connection, uid: str, match: Match) -> None:
        async with self.sessionmaker() as session:
            await practice_rooms.validate_invitation(session, uid, match)
        # Neither an expired room code nor a superseded socket can reuse an authorization.
        room = self.store.rooms.get(match.room_code)
        if room is None or room.match is not match or self.connections.get(uid) is not conn:
            raise service.BattleError('expired', 'Час очікування в кімнаті минув.')

    async def _practice(self, conn: Connection, account: Profile, command: CreateRoom | PlayGhost) -> None:
        self.store.ensure_free(account.user_id)
        uid = UUID(account.user_id)
        async with self.sessionmaker() as session:
            if isinstance(command, PlayGhost):
                plan = await recordings.playback(session, uid, command.recording_id)
            else:
                assert command.settings is not None
                plan = await practice_rooms.prepare(session, uid, command.settings)
        if self.connections.get(account.user_id) is not conn:
            return
        match = service.create_room(
            self.store,
            account,
            c.FORMAT_DUEL,
            timers.now_ms(),
            mode='classic',
            topic=plan.topic,
            difficulty=plan.difficulty,
            plan=plan,
        )
        self.timers.arm(self._room(match))
        await self.send.broadcast(match)

    async def _resume(self, conn: Connection, user_id: str, room_code: str, seed: int) -> None:
        room = self.store.rooms.get(room_code)
        if room is not None and room.match.seed == seed and room.match.seat_of(user_id) is not None:
            await self.send.personal(conn, room.match, user_id)
            return
        try:
            settled = await load_settled_battle(self.sessionmaker, room_code, seed, UUID(user_id))
        except Exception:
            # Storage is unreadable: the client must not keep a stale view. Closing makes the client
            # reconnect and resume.
            logger.exception('Battle resume lookup failed for room %s', room_code)
            await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')
            await conn.disconnect('retry')
            return
        await self.send.restored(conn, user_id, room_code, seed, settled)

    def _room(self, match: Match) -> Room:
        room = self.store.rooms.get(match.room_code)
        assert room is not None
        return room

    async def _advance(self, room: Room, match: Match) -> None:
        """Acts on a match that just changed phase: settle, close, or publish and re-arm."""
        if match.status is Status.SETTLING:
            self._start_settlement(room, match)
        elif match.terminal:
            await self._finish(room, match)
        else:
            # Transfer timer ownership before yielding. Otherwise a fast answer can cancel
            # the old phase task while it is still sending the new prompt to a slower peer.
            self.timers.arm(room)
            await self.send.broadcast(match)

    def _start_settlement(self, room: Room, match: Match) -> None:
        """Own the write separately from phase timers and connection handlers."""
        room.tasks['settlement'] = asyncio.create_task(self._settle(room, match))

    async def _settle(self, room: Room, match: Match) -> None:
        """One database write per finished match. A failure leaves the room failed and retryable, unrated."""
        await self.send.broadcast(match)
        if match.practice and match.practice.replay:
            settlement.finish_replay(match)
            await self._finish(room, match)
            return
        try:
            settled = await asyncio.wait_for(
                record_ranked_match(self.sessionmaker, settlement.ranked_battle(match)),
                timeout=c.SETTLE_TIMEOUT_MS / 1000,
            )
        except Exception:
            logger.exception('Battle settlement failed for room %s', match.room_code)
            service.mark_failed(match, timers.now_ms())
            await self.send.broadcast(match)
            self.timers.arm(room)
            return
        service.mark_settled(match, settlement.seat_results(settled), settled.winner_team_id)
        await self._finish(room, match)

    async def _finish(self, room: Room, match: Match) -> None:
        """Final broadcast, then release: the room, its timers and its seats' presence."""
        try:
            await self.send.broadcast(match)
        finally:
            self.timers.stop(room)
            service.release(self.store, match)
