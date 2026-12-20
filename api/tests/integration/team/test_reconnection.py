"""Recovering one held seat or reading a persisted outcome after restart."""

import asyncio
from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.schemas.team_commands import (
    CreateRoom,
    JoinRoom,
    LeaveRoom,
    QueueJoin,
    Resume,
    SetReady,
    SubmitAnswer,
)
from src.services.team import hub as hub_module
from src.services.team import service as team_service
from src.services.team import timers
from src.services.team.hub import Hub
from tests.integration.team.hub_client import (
    PhaseClock,
    Player,
    counts,
    crash,
    duel,
    play_match,
    play_round,
    player,
    rating_points,
    until,
)


async def test_reconnect_restores_the_same_slot_round_and_own_answer(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    # Keep the phase clock fixed while database and socket operations are awaited.
    # Explicitly release the phase timer only after reconnect has been checked.
    clock = 1_000_000
    release = asyncio.Event()

    async def controlled_sleep(_at_ms: int) -> None:
        await release.wait()

    monkeypatch.setattr(timers, 'now_ms', lambda: clock)
    monkeypatch.setattr(timers, '_sleep_until', controlled_sleep)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = hub.store.rooms[code].match.round
    assert current is not None and current.index == 0 and not current.revealed
    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    before = a.view()

    await hub.close(a.conn)
    assert b.view()['seats'][before['youSeatIndex']]['connected'] is False

    a.reconnect(hub)
    await a.hello()
    after = a.view()
    assert after['youSeatIndex'] == before['youSeatIndex']
    assert after['round']['id'] == current.id
    assert after['round']['myChoiceId'] == current.correct_choice_id
    assert after['seats'][before['youSeatIndex']]['connected'] is True
    assert b.view()['seats'][before['youSeatIndex']]['connected'] is True

    # Advancing the same clock to the deadline exercises the real timer transition.
    phase_timer = hub.store.rooms[code].tasks['phase']
    clock = current.deadline_ms
    release.set()
    await phase_timer
    assert a.view()['round']['id'] == current.id
    assert a.view()['round']['revealed'] is True


@pytest.mark.parametrize('origin', ['queue', 'friend'])
async def test_last_ready_seat_returning_starts_the_match_at_once(
    origin: str,
    fast_clock: PhaseClock,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    """A ready match waits while one seat is away; the seat's return starts it at once."""
    hub = new_hub()
    stays = await player(hub, sessionmaker, 'Альфа')
    leaves_and_returns = await player(hub, sessionmaker, 'Бета')
    if origin == 'queue':
        await stays.send(QueueJoin(format='duel'))
        await leaves_and_returns.send(QueueJoin(format='duel'))
    else:
        await stays.send(CreateRoom(format='duel'))
        await leaves_and_returns.send(JoinRoom(code=stays.view()['roomCode']))
    code = stays.view()['roomCode']

    await leaves_and_returns.send(SetReady(ready=True))
    await hub.close(leaves_and_returns.conn)
    await stays.send(SetReady(ready=True))
    assert stays.status() == 'waiting'  # ready, but one seat has no connection

    leaves_and_returns.reconnect(hub)
    await leaves_and_returns.hello()
    assert stays.status() == 'playing'
    assert leaves_and_returns.status() == 'playing'
    assert leaves_and_returns.view()['round']['index'] == 0
    assert code in hub.store.rooms


async def test_failed_resume_lookup_closes_for_a_retry(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    hub = new_hub()
    a = await player(hub, sessionmaker, 'Альфа')

    async def broken(*args: object, **kwargs: object) -> None:
        raise RuntimeError('database is down')

    monkeypatch.setattr(hub_module, 'load_settled_battle', broken)
    await a.send(Resume(room_code='ABCDEF', seed=7))
    assert a.errors() == ['internal']
    assert a.ws.closed_with == 1013
    assert a.conn.closed is True


async def test_grace_expiry_cancels_the_match_unrated(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 80)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await hub.close(a.conn)
    await until(lambda: code not in hub.store.rooms)
    assert b.view()['status'] == 'cancelled'
    assert b.view()['cancelReason'] == 'disconnected'
    assert await counts(sessionmaker) == (0, 0)
    assert await rating_points(sessionmaker, a.user_id) is None


async def test_grace_expiry_during_settlement_does_not_settle_twice(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 30)
    real = hub_module.record_ranked_match
    gate = asyncio.Event()
    calls: list[object] = []

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        calls.append(battle)
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'settling')
    await hub.close(a.conn)
    grace_key = f'grace:{a.user_id}'
    # Wait for this seat's grace timer to fire (it removes its own key), not for a fixed delay.
    await until(lambda: grace_key not in hub.store.rooms[code].tasks)
    assert len(calls) == 1
    assert b.status() == 'settling'

    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert len(calls) == 1
    assert b.view()['status'] == 'finished'


async def test_reconnect_during_settlement_keeps_the_write_and_releases_seats(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    entered = asyncio.Event()
    gate = asyncio.Event()
    calls: list[object] = []

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        calls.append(battle)
        entered.set()
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await entered.wait()
    await hub.close(a.conn)
    a.reconnect(hub)
    await a.hello()
    assert a.status() == 'settling'
    assert not hub.store.rooms[code].tasks['settlement'].done()
    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert a.status() == b.status() == 'finished'
    assert len(calls) == 1
    assert await counts(sessionmaker) == (1, 2)
    assert a.user_id not in hub.store.presence and b.user_id not in hub.store.presence


async def test_restart_before_commit_is_lost_unrated_and_the_next_match_is_playable(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(team_service, 'new_room_code', lambda _store: 'ABCDEF')
    old = new_hub()
    a, b, code = await duel(old, sessionmaker)
    seed = old.store.rooms[code].match.seed
    await crash(old)  # the API process dies mid-match

    fresh = new_hub()
    a.reconnect(fresh)
    await a.hello()
    await a.send(Resume(room_code=code, seed=seed))
    assert a.view()['status'] == 'cancelled'
    assert a.view()['cancelReason'] == 'lost'
    assert await counts(sessionmaker) == (0, 0)

    b.reconnect(fresh)
    await b.hello()
    await a.send(QueueJoin(format='duel'))
    await b.send(QueueJoin(format='duel'))
    next_code = a.view()['roomCode']
    assert next_code == code
    await a.send(SetReady(ready=True))
    await b.send(SetReady(ready=True))
    assert a.status() == 'playing'
    await play_round(a, b, fresh.store, next_code, 0, a_correct=True, b_correct=True)
    assert a.view()['round']['revealed'] is True


async def test_restart_after_commit_rehydrates_the_outcome_for_participants_only(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    old = new_hub()
    a, b, code = await duel(old, sessionmaker)
    seed = old.store.rooms[code].match.seed
    await play_match(a, b, old.store, code)
    await until(lambda: code not in old.store.rooms)
    await crash(old)

    fresh = new_hub()
    a.reconnect(fresh)
    await a.hello()
    await a.send(Resume(room_code=code, seed=seed))
    stored = a.view()
    assert stored['status'] == 'finished'
    assert stored['result']['winnerTeamId'] == stored['seats'][stored['youSeatIndex']]['teamId']
    assert sorted(seat['ratingDelta'] for seat in stored['result']['seats']) == [-20, 20]

    stranger = await player(fresh, sessionmaker, 'Сторонній')
    await stranger.send(Resume(room_code=code, seed=seed))
    assert stranger.view()['cancelReason'] == 'lost'
    assert stranger.view()['result'] is None

    b.reconnect(fresh)
    await b.hello()
    await b.send(Resume(room_code=code, seed=seed + 1))  # a wrong seed never matches a committed battle
    assert b.view()['cancelReason'] == 'lost'


async def test_superseded_socket_is_closed_and_its_late_close_is_ignored(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, _ = await duel(hub, sessionmaker)
    newer = Player(hub, a.user_id, a.token)
    await newer.hello()
    assert a.ws.closed_with == 4000
    await a.hello()
    assert hub.connections[a.user_id] is newer.conn and newer.ws.closed_with is None
    # An authenticated command may finish its database lookup after the connection has been replaced.
    prompt = newer.view()['round']
    await a.send(SubmitAnswer(prompt['id'], prompt['choices'][0]['id']))
    await a.send(LeaveRoom())
    assert hub.active_rooms == 1 and hub.is_playing(newer.user_id)
    assert not hub.store.match_for(a.user_id).round.answers
    await hub.close(a.conn)  # the old socket's close handler runs late
    assert hub.connections[a.user_id] is newer.conn
    assert b.view()['seats'][a.view()['youSeatIndex']]['connected'] is True
