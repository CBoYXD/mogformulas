"""Controlled phase timers for hub tests. HTTP and WS tests do not opt in to these fixtures."""

from collections.abc import AsyncIterator, Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.services.team import timers
from src.services.team.hub import Hub
from tests.integration.team.hub_client import ClockedStore, PhaseClock, crash


@pytest.fixture
def fast_clock(monkeypatch: pytest.MonkeyPatch) -> PhaseClock:
    clock = PhaseClock()
    monkeypatch.setattr(timers, 'now_ms', lambda: clock.now)
    monkeypatch.setattr(timers, '_sleep_until', clock.sleep_until)
    monkeypatch.setattr(c, 'REVEAL_MS', 20)
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 60_000)
    return clock


@pytest.fixture
async def hubs() -> AsyncIterator[list[Hub]]:
    created: list[Hub] = []
    yield created
    for hub in created:
        await crash(hub)


@pytest.fixture
def new_hub(
    hubs: list[Hub], sessionmaker: async_sessionmaker[AsyncSession], fast_clock: PhaseClock
) -> Callable[[], Hub]:
    def make() -> Hub:
        store = ClockedStore()
        store.clock = fast_clock
        hub = Hub(sessionmaker, store)
        hubs.append(hub)
        return hub

    return make
