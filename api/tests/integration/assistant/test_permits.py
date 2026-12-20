"""The real app checks the account and the current contest at both ends of a permit."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.ratings import RankedMinute
from src.services.ratings import minute
from tests.helpers import register


async def test_permit_consumed_during_contest_cannot_be_replayed(
    client: AsyncClient,
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    now = datetime(2026, 5, 5, 13, tzinfo=UTC)
    monkeypatch.setattr(minute, 'clock', lambda: now)
    player = await register(client, 'viktoriia')
    browser = {'x-mog-tutor': '1', 'origin': 'https://testserver'}
    helper = {'x-mog-companion': '1'}
    issue, redeem = '/api/assistant/permit', '/api/assistant/consume'
    permit = await client.post(issue, headers=browser)
    assert permit.status_code == 200 and permit.headers['cache-control'] == 'no-store'
    assert (await client.post('/api/ratings/minute/start')).status_code == 200
    async with sessionmaker() as db:
        row = await db.get(RankedMinute, (now.date(), UUID(str(player['uid']))))
        assert row is not None and row.started_at == now
    assert (await client.post(issue, headers=browser)).status_code == 409
    assert (await client.post(redeem, headers=helper, json=permit.json())).status_code == 409
    now += timedelta(seconds=60)
    assert (await client.post(redeem, headers=helper, json=permit.json())).status_code == 401
    fresh = await client.post(issue, headers=browser)
    assert fresh.status_code == 200
    assert (await client.post(redeem, headers=helper, json=fresh.json())).status_code == 200
    assert (await client.post(redeem, headers=helper, json=fresh.json())).status_code == 401
