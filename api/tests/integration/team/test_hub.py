"""Session identity, queue membership and readiness in private rooms."""

from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.core.ratings import START_RATING
from src.schemas.team_commands import (
    CreateRoom,
    JoinRoom,
    LeaveRoom,
    QueueJoin,
    QueueLeave,
    SetReady,
)
from src.services.auth import service as auth_service
from src.services.team.hub import Hub
from tests.integration.team.hub_client import PhaseClock, make_account, player, until


async def test_session_token_resolves_to_its_account_only_while_live(
    new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    user_id, token = await make_account(sessionmaker, 'Альфа')
    account = await hub.account(token)
    assert account is not None
    assert (account.user_id, account.callsign, account.rating_points) == (user_id, 'Альфа', START_RATING)
    assert await hub.account(None) is None
    assert await hub.account('not-a-real-token') is None


async def test_logged_out_session_stops_resolving(
    new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    _, token = await make_account(sessionmaker, 'Альфа')
    assert await hub.account(token) is not None
    async with sessionmaker() as session:
        await auth_service.logout(session, token)
    assert await hub.account(token) is None


async def test_friend_duel_starts_only_when_both_are_ready(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    host = await player(hub, sessionmaker, 'Господар')
    guest = await player(hub, sessionmaker, 'Гість')
    await host.send(CreateRoom(format='duel'))
    code = host.view()['roomCode']
    await guest.send(JoinRoom(code=code))
    assert len(guest.view()['seats']) == 2
    await host.send(SetReady(ready=True))
    assert host.status() == 'waiting'
    await guest.send(SetReady(ready=True))
    assert host.status() == 'playing'
    assert guest.status() == 'playing'


async def test_friend_room_drops_a_leaver_before_the_match_starts(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    host = await player(hub, sessionmaker, 'Господар')
    guest = await player(hub, sessionmaker, 'Гість')
    await host.send(CreateRoom(format='duel'))
    code = host.view()['roomCode']
    await guest.send(JoinRoom(code=code))
    await guest.send(LeaveRoom())
    assert len(host.view()['seats']) == 1
    assert guest.user_id not in hub.store.presence
    assert host.status() == 'waiting'


async def test_duel_starts_only_when_both_players_are_ready(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    players = [await player(hub, sessionmaker, f'Гравець {index}') for index in range(2)]
    await players[0].send(CreateRoom(format='duel'))
    code = players[0].view()['roomCode']
    await players[1].send(JoinRoom(code=code))
    assert [seat['teamId'] for seat in players[0].view()['seats']] == ['alpha', 'omega']
    assert [team['seatCount'] for team in players[0].view()['teams']] == [1, 1]

    await players[0].send(SetReady(ready=True))
    assert players[0].status() == 'waiting'
    await players[1].send(SetReady(ready=True))
    assert players[0].status() == 'playing'


async def test_unknown_room_code_and_actions_outside_a_room_are_stable_errors(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    lonely = await player(hub, sessionmaker, 'Самотній')
    await lonely.send(JoinRoom(code='ZZZZZZ'))
    await lonely.send(SetReady(ready=True))
    assert lonely.errors() == ['not_found', 'not_in_room']


async def test_leaving_the_queue_clears_it_and_its_expiry(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    waiting = await player(hub, sessionmaker, 'Альфа')
    await waiting.send(QueueJoin(format='duel'))
    assert waiting.user_id in hub.timers.queue_tasks
    await waiting.send(QueueLeave())
    assert waiting.user_id not in hub.timers.queue_tasks
    assert waiting.user_id not in hub.store.presence
    assert waiting.ws.sent[-1] == {'type': 'queue', 'queue': None}


async def test_queue_entries_expire_on_their_own(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'QUEUE_TTL_MS', 60)
    hub = new_hub()
    waiting = await player(hub, sessionmaker, 'Альфа')
    await waiting.send(QueueJoin(format='duel'))
    entry = hub.store.queue('duel')[0]
    await fast_clock.advance_to(entry.expires_ms, hub.timers.queue_tasks[waiting.user_id])
    await until(lambda: waiting.user_id not in hub.store.presence)
    assert waiting.ws.sent[-1] == {'type': 'queue', 'queue': None, 'reason': 'expired'}
