import asyncio
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from src.services.ratings import minute
from tests.helpers import register

ROOT = '/api/ratings/minute'
NOON = datetime(2026, 12, 19, 10, tzinfo=UTC)


async def test_minute_server_owns_time_and_choices(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = NOON
    monkeypatch.setattr(minute, 'clock', lambda: now)
    assert (await client.get(ROOT + '/board')).json()['entries'] == []
    assert (await client.post(ROOT + '/start')).status_code == 401
    await register(client, 'hourglass')
    assert (await client.get(ROOT)).json() is None
    attempt = (await client.post(ROOT + '/start')).json()
    assert attempt['remainingMs'] == 60_000
    prompt = attempt['prompt']
    assert set(prompt) == {'text', 'choices'}
    assert len(set(prompt['choices'])) == 4
    q = minute.questions(NOON.date())[0]
    idx = prompt['choices'].index(q.options[q.correct])
    pick = {'day': attempt['day'], 'index': 0, 'choice': idx, 'score': 5000}
    assert (await client.post(ROOT + '/answer', json={**pick, 'choice': 4})).status_code == 400
    assert (await client.post(ROOT + '/answer', json={**pick, 'index': 1})).json() == attempt
    # Repeated submission from another tab may not earn a second point.
    frames = await asyncio.gather(*(client.post(ROOT + '/answer', json=pick) for _ in range(2)))
    assert all(frame.json()['score'] == frame.json()['answered'] == 1 for frame in frames)
    assert (await client.get(ROOT + '/board')).json()['entries'] == []
    now += timedelta(seconds=41)
    resumed = (await client.post(ROOT + '/start')).json()
    assert resumed['remainingMs'] == 19_000 and resumed['answered'] == 1
    q = minute.questions(NOON.date())[1]
    wrong = resumed['prompt']['choices'].index(q.options[(q.correct + 1) % 4])
    incorrect = (await client.post(ROOT + '/answer', json={**pick, 'index': 1, 'choice': wrong})).json()
    assert incorrect['reviews'] == []
    now += timedelta(seconds=19)
    closed = (await client.post(ROOT + '/answer', json={**pick, 'index': 2})).json()
    assert closed['prompt'] is None and closed['answered'] == 2
    assert len(closed['reviews']) == 2
    assert closed['reviews'][0]['given'] == closed['reviews'][0]['expected']
    assert closed['reviews'][1]['expected'] == q.options[q.correct]
    assert closed['reviews'][1]['formulaId'] == q.formula_id
    assert closed['reviews'][1]['given'] == q.options[(q.correct + 1) % 4]
    board = (await client.get(ROOT + '/board')).json()['entries']
    assert len(board) == 1 and board[0]['score'] == 1 and board[0]['answered'] == 2
    now += timedelta(days=1)
    assert (await client.get(ROOT)).json() is None
    assert (await client.get(ROOT + '/board')).json()['entries'] == []


async def test_minute_kyiv_cutoff(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    near_midnight = datetime(2026, 12, 20, 23, 59, 45, tzinfo=minute.KYIV).astimezone(UTC)
    monkeypatch.setattr(minute, 'clock', lambda: near_midnight)
    await register(client, 'timezones')
    assert (await client.post(ROOT + '/start')).status_code == 409
    near_midnight += timedelta(seconds=16)
    assert (await client.post(ROOT + '/start')).json()['day'] == '2026-12-21'
