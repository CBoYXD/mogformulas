"""Signed-in players with recorded frames, a controllable phase clock and real database sessions."""

import asyncio
import json
from collections.abc import Callable
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.api.team import Connection
from src.core import team as c
from src.models.ratings import OnlineRating, TeamMatch, TeamMatchParticipant
from src.schemas.auth import RegisterRequest
from src.schemas.team_commands import (
    QueueJoin,
    SetReady,
    SubmitAnswer,
)
from src.services.auth import service as auth_service
from src.services.team.domain import Round
from src.services.team.hub import Hub
from src.services.team.store import Store


class FakeWs:
    """Records every frame the hub sends and how the socket was closed."""

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.closed_with: int | None = None

    async def send_json(self, data: object) -> None:
        self.sent.append(json.loads(json.dumps(data)))

    async def close(self, code: int = 1000) -> None:
        self.closed_with = code


class Player:
    """One signed-in browser: its own socket, its own frames."""

    def __init__(self, hub: Hub, user_id: str, token: str) -> None:
        self.hub = hub
        self.user_id = user_id
        self.token = token
        self.ws = FakeWs()
        self.conn = Connection(self.ws, token)  # type: ignore[arg-type]

    async def hello(self) -> None:
        account = await self.hub.account(self.token)
        assert account is not None
        await self.hub.hello(self.conn, account)

    async def send(self, command: object) -> None:
        account = await self.hub.account(self.token)
        assert account is not None
        await self.hub.handle(self.conn, account, command)  # type: ignore[arg-type]

    def reconnect(self, hub: Hub) -> None:
        """A new socket with the same session token, as after a dropped connection or an API restart."""
        self.hub = hub
        self.ws = FakeWs()
        self.conn = Connection(self.ws, self.token)  # type: ignore[arg-type]

    def battle(self) -> dict[str, Any] | None:
        """The last battle frame sent; None when the last one cleared the view."""
        frames = [frame['battle'] for frame in self.ws.sent if frame.get('type') == 'battle']
        return frames[-1] if frames else None

    def view(self) -> dict[str, Any]:
        battle = self.battle()
        assert battle is not None, 'expected a battle view'
        return battle

    def status(self) -> str | None:
        battle = self.battle()
        return battle['status'] if battle is not None else None

    def errors(self) -> list[str]:
        return [frame['code'] for frame in self.ws.sent if frame.get('type') == 'error']


class PhaseClock:
    def __init__(self) -> None:
        self.now = 1_000_000
        self.changed = asyncio.Event()

    async def sleep_until(self, deadline: int) -> None:
        while self.now < deadline:
            self.changed.clear()
            await self.changed.wait()

    async def advance_to(self, deadline: int, task: asyncio.Task[None]) -> None:
        assert deadline >= self.now
        self.now = deadline
        self.changed.set()
        await task


class ClockedStore(Store):
    clock: PhaseClock


async def crash(hub: Hub) -> None:
    """The process dies: every timer stops, nothing is persisted, the in-memory store is gone."""
    tasks = list(hub.timers.queue_tasks.values())
    for room in hub.store.rooms.values():
        tasks.extend(room.tasks.values())
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    hub.timers.queue_tasks.clear()
    hub.store.rooms.clear()


async def make_account(sessionmaker: async_sessionmaker[AsyncSession], callsign: str) -> tuple[str, str]:
    async with sessionmaker() as session:
        user, token = await auth_service.register(
            session,
            RegisterRequest.model_validate(
                {'username': f'battle{uuid4().hex[:10]}', 'password': uuid4().hex, 'callsign': callsign}
            ),
        )
    return user.uid, token


async def player(hub: Hub, sessionmaker: async_sessionmaker[AsyncSession], callsign: str) -> Player:
    user_id, token = await make_account(sessionmaker, callsign)
    signed_in = Player(hub, user_id, token)
    await signed_in.hello()
    return signed_in


UNTIL_TIMEOUT_S = 5.0


async def until(predicate: Callable[[], bool]) -> None:
    loop = asyncio.get_running_loop()
    deadline = loop.time() + UNTIL_TIMEOUT_S
    while not predicate():
        assert loop.time() < deadline, 'timed out waiting for the battle to progress'
        await asyncio.sleep(0.01)


async def counts(sessionmaker: async_sessionmaker[AsyncSession]) -> tuple[int, int]:
    async with sessionmaker() as session:
        matches = await session.scalar(select(func.count()).select_from(TeamMatch))
        participants = await session.scalar(select(func.count()).select_from(TeamMatchParticipant))
    return int(matches or 0), int(participants or 0)


async def rating_points(sessionmaker: async_sessionmaker[AsyncSession], user_id: str) -> int | None:
    async with sessionmaker() as session:
        return await session.scalar(
            select(OnlineRating.rating_points).where(OnlineRating.user_id == UUID(user_id))
        )


async def open_round(store: Store, room_code: str, index: int) -> Round:
    """Waits until round `index` accepts answers, i.e. the previous reveal has closed."""
    room = store.rooms[room_code]
    previous = room.match.round
    if previous is not None and previous.revealed and previous.index < index:
        assert previous.reveal_until_ms is not None
        assert isinstance(store, ClockedStore)
        await store.clock.advance_to(previous.reveal_until_ms, room.tasks['phase'])

    def open_now() -> bool:
        room = store.rooms.get(room_code)
        current = room.match.round if room is not None else None
        return current is not None and current.index == index and not current.revealed

    await until(open_now)
    current = store.rooms[room_code].match.round
    assert current is not None
    return current


def choice_for(current: Round, correct: bool) -> str:
    if correct:
        return current.correct_choice_id
    return next(choice_id for choice_id, _ in current.choices if choice_id != current.correct_choice_id)


async def play_round(
    a: Player, b: Player, store: Store, room_code: str, index: int, *, a_correct: bool, b_correct: bool
) -> None:
    current = await open_round(store, room_code, index)
    await a.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, a_correct)))
    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, b_correct)))


async def play_match(a: Player, b: Player, store: Store, room_code: str) -> None:
    """Every round: `a` answers correctly, `b` answers wrong, so `a`'s team wins."""
    for index in range(c.ROUNDS):
        await play_round(a, b, store, room_code, index, a_correct=True, b_correct=False)
    room = store.rooms[room_code]
    current = room.match.round
    assert current is not None and current.reveal_until_ms is not None
    assert isinstance(store, ClockedStore)
    await store.clock.advance_to(current.reveal_until_ms, room.tasks['phase'])


async def duel(hub: Hub, sessionmaker: async_sessionmaker[AsyncSession]) -> tuple[Player, Player, str]:
    """Two strangers matched through the queue, both ready, round one open."""
    a = await player(hub, sessionmaker, 'Альфа')
    b = await player(hub, sessionmaker, 'Бета')
    await a.send(QueueJoin(format='duel'))
    queued = a.ws.sent[-1]
    assert queued['type'] == 'queue' and queued['queue']['format'] == 'duel'
    await b.send(QueueJoin(format='duel'))
    code = a.view()['roomCode']
    assert b.view()['roomCode'] == code
    await a.send(SetReady(ready=True))
    await b.send(SetReady(ready=True))
    assert a.status() == 'playing' and b.status() == 'playing'
    return a, b, code
