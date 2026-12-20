import asyncio
from datetime import UTC, datetime, timedelta
from uuid import UUID

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.ratings import RankedMinute
from src.services.ratings import minute
from tests.helpers import make_client, register


async def test_duplicate_and_late_picks_survive_new_sessions(
    client: AsyncClient,
    app: FastAPI,
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    now = datetime(2026, 5, 4, 13, tzinfo=UTC)
    monkeypatch.setattr(minute, 'clock', lambda: now)
    player = await register(client, 'persisted-minute')
    uid = UUID(str(player['uid']))
    root = '/api/ratings/minute'
    state = (await client.post(f'{root}/start')).json()
    day = now.date()
    assert state['day'] == day.isoformat()
    question = minute.questions(day)[0]
    index = state['prompt']['choices'].index(question.options[question.correct])
    pick = {'day': state['day'], 'index': 0, 'choice': index}
    async with make_client(app) as tab:
        tab.cookies.update(client.cookies)
        responses = await asyncio.gather(*(c.post(f'{root}/answer', json=pick) for c in (client, tab)))
        assert all((r.status_code, r.json()['score'], r.json()['answered']) == (200, 1, 1) for r in responses)
        assert (await tab.get(root)).json() == responses[0].json()
        now += timedelta(seconds=60)
        late = await tab.post(f'{root}/answer', json={**pick, 'index': 1})
        assert late.json()['answered'] == 1 and late.json()['prompt'] is None
        assert (await client.post(f'{root}/start')).json() == late.json()
    async with sessionmaker() as db:
        row = await db.get(RankedMinute, (day, uid))
        assert row.choices == [question.correct] and row.score == 1


async def test_pick_queued_behind_a_row_lock_is_timed_when_the_lock_is_acquired(
    client: AsyncClient,
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from tests.integration.locks import wait_for_blocked_requests

    now = datetime(2026, 5, 4, 13, tzinfo=UTC)
    monkeypatch.setattr(minute, 'clock', lambda: now)
    uid = UUID(str((await register(client, 'locked-minute'))['uid']))
    root = '/api/ratings/minute'
    state = (await client.post(f'{root}/start')).json()
    key = now.date(), uid
    pick = {'day': state['day'], 'index': 0, 'choice': 0}
    now += timedelta(seconds=59)
    async with asyncio.TaskGroup() as group, sessionmaker() as holder:
        assert await holder.get(RankedMinute, key, with_for_update=True) is not None
        waiting = group.create_task(client.post(f'{root}/answer', json=pick))
        await wait_for_blocked_requests(holder)
        now += timedelta(seconds=1)
        await holder.rollback()
    rejected = waiting.result()
    assert rejected.status_code == 200
    assert rejected.json() == {**state, 'remainingMs': 0, 'prompt': None}
    assert (await client.get(root)).json() == rejected.json()
    assert (await client.get(f'{root}/board')).json()['entries'] == []
    async with sessionmaker() as db:
        stored = await db.get(RankedMinute, key)
        assert stored is not None and stored.choices == [] and stored.score == 0


async def test_reopening_in_last_minute_preserves_the_attempt_but_cannot_start_another(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = datetime(2026, 5, 4, 23, 58, 59, tzinfo=minute.KYIV).astimezone(UTC)
    monkeypatch.setattr(minute, 'clock', lambda: now)
    await register(client, 'midnight')
    root = '/api/ratings/minute'
    first = (await client.post(root + '/start')).json()
    now += timedelta(seconds=2)
    assert (await client.post(root + '/start')).json() == {**first, 'remainingMs': 58_000}
    now += timedelta(seconds=59)
    assert (await client.get(root)).json() is None
    assert (
        await client.post(root + '/answer', json={'day': '2026-05-05', 'index': 0, 'choice': 0})
    ).status_code == 409
    old = await client.post(root + '/answer', json={'day': first['day'], 'index': 0, 'choice': 0})
    assert old.json() == {**first, 'remainingMs': 0, 'prompt': None}
    assert (await client.post(root + '/start')).json()['day'] == '2026-05-05'
