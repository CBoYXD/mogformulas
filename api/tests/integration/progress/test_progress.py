"""Offline-first progress sync: merge safety, auth isolation, and reset."""

from fastapi import FastAPI
from httpx import AsyncClient

from tests.helpers import make_client, register

ROOT = '/api/progress'


async def test_progress_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(ROOT)).status_code == 401
    assert (await client.post(ROOT + '/sync', json={})).status_code == 401
    assert (await client.delete(ROOT)).status_code == 401


async def test_progress_merges_without_losing_newer_offline_work_and_resets_cleanly(
    app: FastAPI, client: AsyncClient
) -> None:
    await register(client, 'alice', 'Аліса')

    # Initial empty state
    empty = (await client.get(ROOT)).json()
    assert empty['revision'] == 0
    assert empty['srs'] == {}

    # Device 1 pushes formula A (t=100) and game blitz=12 and bot match 1
    first = (
        await client.post(
            ROOT + '/sync',
            json={
                'srs': {
                    'm-fsu-1': {'lastReviewedAt': 100, 'correctCount': 1, 'wrongCount': 0},
                },
                'courses': {
                    'reviews': {'alg/a': {'completed': 100, 'passes': 1, 'due': 200}},
                    'last': {'topicId': 'alg', 'lessonId': 'a', 'section': 'explain'},
                },
                'games': {'blitz': 12, 'daily': {'date': '2026-12-20', 'marks': [True, False]}},
                'botHistory': [
                    {'id': 'bot-1', 'playedAt': '2026-12-20T10:00:00Z', 'outcome': 'win'},
                ],
                'appearance': {'accent': 'gold'},
                'studiedCount': 1,
                'masteredCount': 1,
            },
        )
    ).json()
    assert first['revision'] == 1
    assert first['games']['blitz'] == 12

    # Device 2 pushes older m-fsu-1 (t=50 — must NOT overwrite t=100), new m-fsu-2, lower blitz=5, bot match 2
    merged = (
        await client.post(
            ROOT + '/sync',
            json={
                'srs': {
                    'm-fsu-1': {'lastReviewedAt': 50, 'correctCount': 0, 'wrongCount': 1},
                    'm-fsu-2': {'lastReviewedAt': 200, 'correctCount': 2, 'wrongCount': 0},
                },
                'courses': {
                    'reviews': {'alg/b': {'completed': 150, 'passes': 1, 'due': 300}},
                },
                'games': {'blitz': 5, 'survival': 9, 'daily': {'date': '2026-12-20', 'marks': [True, True]}},
                'botHistory': [
                    {'id': 'bot-2', 'playedAt': '2026-12-20T12:00:00Z', 'outcome': 'loss'},
                    {'id': 'bot-1', 'playedAt': '2026-12-20T10:00:00Z', 'outcome': 'win'},
                ],
                'studiedCount': 2,
                'masteredCount': 2,
            },
        )
    ).json()
    assert merged['revision'] == 2
    assert merged['srs']['m-fsu-1']['lastReviewedAt'] == 100
    assert merged['srs']['m-fsu-2']['lastReviewedAt'] == 200
    assert set(merged['courses']['reviews']) == {'alg/a', 'alg/b'}
    assert merged['games']['blitz'] == 12
    assert merged['games']['survival'] == 9
    assert merged['games']['daily']['marks'] == [True, True]
    assert [m['id'] for m in merged['botHistory']] == ['bot-2', 'bot-1']

    # Check account summary counters updated on server
    me = (await client.get('/api/auth/me')).json()
    assert me['studiedCount'] == 2
    assert me['masteredCount'] == 2

    # Another user never sees Alice's progress
    async with make_client(app) as other:
        await register(other, 'bob', 'Боб')
        bob_state = (await other.get(ROOT)).json()
        assert bob_state['srs'] == {} and bob_state['botHistory'] == []

    # Reset clears server progress and user counters
    assert (await client.delete(ROOT)).status_code == 204
    after = (await client.get(ROOT)).json()
    assert after['srs'] == {} and after['botHistory'] == [] and after['revision'] == 0
    me_after = (await client.get('/api/auth/me')).json()
    assert me_after['studiedCount'] == 0 and me_after['masteredCount'] == 0


async def test_progress_rejects_oversized_payload(client: AsyncClient) -> None:
    await register(client, 'alice', 'Аліса')
    oversized = {'srs': {'m-fsu-1': {'blob': 'x' * (512 * 1024 + 1)}}}
    response = await client.post(ROOT + '/sync', json=oversized)
    assert response.status_code == 400
    assert response.json() == {'error': 'Некоректні дані'}
