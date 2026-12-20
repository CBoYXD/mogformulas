"""Check HTTP, independent reads and the rows committed by the real application."""

from http.cookies import SimpleCookie
from uuid import UUID

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.ratings import OfflineRating
from src.models.users import User, UserSession
from tests.helpers import PASSWORD, make_client

Db = async_sessionmaker[AsyncSession]
ACCOUNT = {'username': 'apprentice', 'password': PASSWORD, 'callsign': 'Юлія'}


async def test_errors_and_health_use_the_real_lifespan(client: AsyncClient) -> None:
    assert (await client.get('/api/health')).json() == {'ok': True, 'activeRooms': 0}
    for method, path, body, code, message in [
        ('GET', '/api/wrong', None, 404, 'Не знайдено'),
        ('GET', '/api/auth/register', None, 405, 'Помилка запиту'),
        ('GET', '/api/auth/me', None, 401, 'Потрібен вхід в акаунт'),
        ('POST', '/api/auth/login', b'{', 400, 'Некоректний JSON'),
        ('GET', '/api/leaderboards/online?limit=no', None, 400, 'Некоректні дані'),
    ]:
        response = await client.request(
            method, path, content=body, headers={'Content-Type': 'application/json'}
        )
        assert response.status_code == code
        assert response.headers['cache-control'] == 'no-store'
        assert response.json() == {'error': message}


async def test_session_cookie_and_persisted_profile(
    client: AsyncClient, app: FastAPI, sessionmaker: Db
) -> None:
    signup = await client.post('/api/auth/register', json=ACCOUNT)
    assert signup.status_code == 201
    cookie = SimpleCookie(signup.headers['set-cookie'])['session']
    assert cookie['httponly'] and not cookie['secure'] and cookie['samesite'] == 'lax'
    assert cookie['path'] == '/' and cookie['max-age'] == '2592000'
    uid = UUID(signup.json()['uid'])
    result = {'sessionScore': 36, 'correctCount': 2, 'answeredCount': 3, 'bestStreak': 2}
    assert (await client.post('/api/ratings/offline', json=result)).status_code == 200
    patch = {
        'callsign': '  Марія    В. ',
        'studiedCount': 48,
        'masteredCount': 7,
        'preferredWorld': 'classic',
    }
    response = await client.put('/api/users/me', json=patch)
    assert response.status_code == 200
    async with make_client(app) as other:
        other.cookies.set('session', cookie.value)
        account = (await other.get('/api/auth/me')).json()
        assert account == response.json()
        assert account['callsign'] == 'Марія В.' and account['online']['ratingPoints'] == 1000
        async with sessionmaker() as db:
            owner = await db.get(User, uid)
            assert (owner.callsign, owner.preferred_world, owner.studied_count, owner.mastered_count) == (
                'Марія В.',
                'classic',
                48,
                7,
            )
            row = await db.get(OfflineRating, uid)
            assert (row.callsign, row.total_score, row.games_played) == ('Марія В.', 36, 1)
            assert (await db.scalar(select(UserSession))).user_id == uid
        signout = await client.post('/api/auth/logout')
        assert signout.status_code == 204 and not signout.content
        gone = SimpleCookie(signout.headers['set-cookie'])['session']
        assert gone['max-age'] == '0' and gone['path'] == '/' and gone['httponly']
        assert gone['samesite'] == 'lax' and not gone['secure']
        assert (await other.get('/api/auth/me')).status_code == 401
        async with sessionmaker() as db:
            assert await db.scalar(select(func.count()).select_from(UserSession)) == 0


@pytest.fixture
def https(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv('COOKIE_SECURE', 'true')


async def test_secure_cookie_is_consistent_on_set_and_delete(https: None, app: FastAPI) -> None:
    async with make_client(app) as client:
        client.base_url = 'https://testserver'
        for action in ('register', 'login', 'logout'):
            reply = await client.post(f'/api/auth/{action}', json=ACCOUNT)
            cookie = SimpleCookie(reply.headers['set-cookie'])['session']
            assert cookie['httponly'] and cookie['secure'] and cookie['samesite'] == 'lax'
            assert cookie['path'] == '/'
