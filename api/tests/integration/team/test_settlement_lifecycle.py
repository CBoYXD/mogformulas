"""Retry, shutdown and timeouts around a real settlement."""

import asyncio
from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.core.ratings import START_RATING
from src.schemas.team_commands import (
    LeaveRoom,
    QueueJoin,
    RetrySettlement,
    SubmitAnswer,
)
from src.services.team import hub as hub_module
from src.services.team.hub import Hub
from tests.integration.team.hub_client import (
    PhaseClock,
    counts,
    duel,
    play_match,
    player,
    rating_points,
    until,
)


async def test_settlement_failure_is_retryable_and_never_reported_as_rated(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    attempts: list[int] = []

    async def flaky(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        attempts.append(1)
        if len(attempts) == 1:
            raise RuntimeError('database unavailable')
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', flaky)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'failed')
    assert a.view()['settleRetryable'] is True
    assert a.view()['result'] is None
    assert await counts(sessionmaker) == (0, 0)
    assert await rating_points(sessionmaker, a.user_id) is None

    await a.send(RetrySettlement())
    await until(lambda: a.status() == 'finished')
    assert a.status() == 'finished'
    assert len(attempts) == 2
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, a.user_id) == START_RATING + 20


async def test_settlement_that_does_not_answer_in_time_becomes_retryable(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'SETTLE_TIMEOUT_MS', 60)

    async def hangs(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        await asyncio.sleep(30)
        return None

    monkeypatch.setattr(hub_module, 'record_ranked_match', hangs)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'failed')
    assert a.view()['settleRetryable'] is True
    assert await counts(sessionmaker) == (0, 0)


async def test_commands_while_settling_are_rejected_until_the_write_resolves(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    gate = asyncio.Event()

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'settling')

    await a.send(RetrySettlement())
    await a.send(LeaveRoom())
    await a.send(SubmitAnswer(round_id='x', choice_id='y'))
    assert a.errors() == ['not_failed', 'settling', 'not_playing']

    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert a.status() == 'finished'
    assert await counts(sessionmaker) == (1, 2)


async def test_shutdown_drains_the_real_write_and_cancels_queue_and_grace_timers(
    new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    from sqlalchemy import text

    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    waiting = await player(hub, sessionmaker, 'Черга')
    await waiting.send(QueueJoin(format='duel'))
    expiry = hub.timers.queue_tasks[waiting.user_id]
    assert hub.active_rooms == 1 and hub.is_playing(a.user_id)
    assert not hub.is_playing(waiting.user_id)

    # Hold the insert at the database boundary. A premature engine disposal would lose this result.
    async with sessionmaker() as blocking:
        await blocking.execute(text('LOCK TABLE team_matches IN SHARE MODE'))
        await play_match(a, b, hub.store, code)
        await until(lambda: a.status() == 'settling')
        assert not hub.is_playing(a.user_id)
        await hub.close(a.conn)
        grace = hub.store.rooms[code].tasks[f'grace:{a.user_id}']
        stopping = asyncio.create_task(hub.shutdown())
        await until(lambda: expiry.cancelled() and grace.cancelled())
        assert not stopping.done()
        await blocking.rollback()
    await stopping
    assert not hub.active_rooms and not hub.connections and not hub.store.presence
    assert not hub.timers.queue_tasks and await counts(sessionmaker) == (1, 2)
    await hub.shutdown()


async def test_shutdown_during_a_real_database_timeout_does_not_rearm_a_retry_timer(
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    from sqlalchemy import text

    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    room = hub.store.rooms[code]
    monkeypatch.setattr(c, 'SETTLE_TIMEOUT_MS', 100)
    async with sessionmaker() as blocker:
        await blocker.execute(text('LOCK TABLE team_matches IN SHARE MODE'))
        await play_match(a, b, hub.store, code)
        await until(lambda: a.status() == 'settling')
        await asyncio.wait_for(hub.shutdown(), timeout=4)
        assert all(task.done() for task in room.tasks.values())
    assert not hub.active_rooms and not hub.store.presence
    assert not hub.timers.queue_tasks
    assert await counts(sessionmaker) == (0, 0)
    assert await rating_points(sessionmaker, a.user_id) is None
