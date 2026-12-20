"""A stale tab has a valid cookie for the other player. The expected account is only a veto."""

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.competition import Friendship, WeakSelection
from src.models.ratings import RankedMinute
from tests.helpers import register


async def test_stale_tab_cannot_read_or_change_another_players_private_state(
    client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    previous = await register(client, 'previous')
    current = await register(client, 'current')
    stale = {'X-Mog-Account': str(previous['uid'])}
    ratings, matches = '/api/ratings/minute', '/api/competition'
    for method, path, data in [
        ('GET', ratings, None),
        ('POST', ratings + '/start', None),
        ('POST', ratings + '/answer', {'day': '2026-05-05', 'index': 0, 'choice': 1}),
        ('POST', '/api/auth/logout', None),
        ('GET', matches + '/season', None),
        ('GET', matches + '/friends', None),
        ('GET', matches + '/recordings', None),
        ('PUT', matches + '/weaknesses', {'formulaIds': ['m-fsu-1']}),
        ('POST', matches + '/friends', {'username': previous['username']}),
    ]:
        denied = await client.request(method, path, json=data, headers=stale)
        assert denied.status_code == 401, path
        assert denied.json() == {'error': 'Потрібен вхід в акаунт'}
    assert (await client.get('/api/auth/me')).json()['uid'] == current['uid']
    assert (await client.get(ratings)).json() is None
    assert (await client.get(matches + '/friends')).json()['outgoing'] == []
    async with sessionmaker() as db:
        for table in (Friendship, WeakSelection, RankedMinute):
            assert await db.scalar(select(table)) is None
