from uuid import UUID

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.ratings import OfflineRating
from src.models.users import User
from tests.helpers import register


def payload(score: int, correct: int, answered: int, streak: int) -> dict[str, int]:
    return {'sessionScore': score, 'correctCount': correct, 'answeredCount': answered, 'bestStreak': streak}


async def test_requires_auth(client: AsyncClient) -> None:
    assert (await client.post('/api/ratings/offline', json=payload(1, 1, 1, 1))).status_code == 401


async def test_accumulates_sessions(client: AsyncClient) -> None:
    await register(client, 'player')
    first = await client.post('/api/ratings/offline', json=payload(100, 8, 10, 4))
    assert first.status_code == 200
    assert first.json() == {
        'totalScore': 100,
        'bestScore': 100,
        'gamesPlayed': 1,
        'totalCorrect': 8,
        'totalAnswered': 10,
        'bestStreak': 4,
    }
    second = await client.post('/api/ratings/offline', json=payload(60, 5, 6, 9))
    assert second.json() == {
        'totalScore': 160,
        'bestScore': 100,
        'gamesPlayed': 2,
        'totalCorrect': 13,
        'totalAnswered': 16,
        'bestStreak': 9,
    }
    assert (await client.get('/api/auth/me')).json()['offline'] == second.json()


async def test_clamps_inputs(client: AsyncClient) -> None:
    await register(client, 'player')
    response = await client.post('/api/ratings/offline', json=payload(5_000_000, 900, 800, 9999))
    assert response.json() == {
        'totalScore': 1_000_000,
        'bestScore': 1_000_000,
        'gamesPlayed': 1,
        'totalCorrect': 500,
        'totalAnswered': 500,
        'bestStreak': 500,
    }
    negative = await client.post('/api/ratings/offline', json=payload(-5, -3, -1, -2))
    assert negative.json()['totalScore'] == 1_000_000
    assert negative.json()['gamesPlayed'] == 2
    assert negative.json()['totalAnswered'] == 500


async def test_changed_account_rejects_stale_profile_and_queue_writes(
    client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    first = await register(client, 'first-login')
    second = await register(client, 'fresh-login')
    other_id = UUID(str(second['uid']))
    stale = {'X-Mog-Account': str(first['uid'])}
    score = await client.post('/api/ratings/offline', headers=stale, json=payload(50, 1, 1, 1))
    rename = await client.put('/api/users/me', headers=stale, json={'callsign': 'Зміна'})
    assert score.status_code == rename.status_code == 401
    assert score.json() == rename.json() == {'error': 'Потрібен вхід в акаунт'}
    async with sessionmaker() as db:
        assert await db.get(OfflineRating, other_id) is None
        user = await db.get(User, other_id)
        assert user.callsign == second['callsign']
    fresh = {'X-Mog-Account': str(second['uid'])}
    saved = await client.post('/api/ratings/offline', headers=fresh, json=payload(30, 2, 3, 2))
    assert saved.status_code == 200
    assert (await client.get('/api/auth/me')).json()['offline'] == saved.json()
    async with sessionmaker() as db:
        assert (await db.get(OfflineRating, other_id)).total_score == 30
