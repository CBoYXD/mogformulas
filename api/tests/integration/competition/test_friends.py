import asyncio
from uuid import UUID, uuid4

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.competition import Friendship, WeakSelection
from tests.helpers import make_client, register

ROOT = '/api/competition'
FRIENDS = ROOT + '/friends'
WEAK = ROOT + '/weaknesses'


async def test_guests_can_read_standings_and_catalog_but_no_learner_data(client: AsyncClient) -> None:
    options = (await client.get(ROOT + '/catalog')).json()
    assert (options['minSeconds'], options['maxSeconds'], options['maxRounds']) == (5, 120, 25)
    assert len({item['formulaId'] for item in options['formulas']}) == 616
    assert all(set(item) == {'formulaId', 'stem', 'level'} for item in options['formulas'])
    assert (await client.get(ROOT + '/season')).json()['me'] is None
    for path in ('/friends', '/recordings', f'/friends/{uuid4()}'):
        response = await client.get(ROOT + path)
        assert response.status_code == 401 and set(response.json()) == {'error'}
    for month in ('2025-13', '17', '9999-01', '2025-0X'):
        response = await client.get(ROOT + '/season', params={'month': month})
        assert response.status_code == 400 and set(response.json()) == {'error'}


async def test_only_an_invitee_can_accept_and_either_party_can_revoke(
    app: FastAPI, client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    alice = await register(client, 'alice', 'Аліса')
    async with make_client(app) as peer, make_client(app) as stranger:
        bob = await register(peer, 'bob', 'Богдан')
        await register(stranger, 'stranger')
        target = f'{FRIENDS}/{bob["uid"]}'
        invitation = f'{FRIENDS}/{alice["uid"]}'
        assert (await client.post(FRIENDS, json={'username': 'alice'})).status_code == 400
        assert (await client.post(FRIENDS, json={'username': 'absent'})).status_code == 404
        assert (await client.post(FRIENDS, json={'username': ' Bob '})).status_code == 204
        assert (await peer.post(FRIENDS, json={'username': 'alice'})).status_code == 409
        for viewer in (stranger, client):
            assert (await viewer.post(target + '/accept')).status_code == 404
            assert (await viewer.get(target)).status_code == 404
        assert (await stranger.delete(target)).status_code == 404

        outgoing = (await client.get(FRIENDS)).json()
        assert outgoing['outgoing'] == [{'uid': bob['uid'], 'callsign': 'Богдан', 'rating': 1000}]
        assert outgoing['incoming'] == outgoing['friends'] == []
        assert (await peer.get(FRIENDS)).json()['incoming'][0]['uid'] == alice['uid']
        async with sessionmaker() as session:
            row = (await session.scalars(select(Friendship))).one()
            assert not row.accepted and row.sender_id == UUID(alice['uid'])
        assert (await peer.post(invitation + '/accept')).status_code == 204
        assert (await peer.post(invitation + '/accept')).status_code == 404
        comparison = (await client.get(target)).json()
        assert comparison['friend'] == outgoing['outgoing'][0]
        assert comparison['me'] == comparison['them'] == {'wins': 0, 'streak': 0, 'bestStreak': 0}
        assert comparison['topics'] == comparison['history'] == comparison['recordings'] == []
        assert (await stranger.get(target)).status_code == 404

        keys = ['m-fsu-1', 'm-trig-a9', 'm-int-15']
        assert (await client.put(WEAK, json={'formulaIds': keys})).status_code == 204
        assert (await peer.get(invitation)).json()['commonFormulaIds'] == []
        assert (await peer.put(WEAK, json={'formulaIds': keys[1:]})).status_code == 204
        assert set((await client.get(target)).json()['commonFormulaIds']) == set(keys[1:])
        assert (await client.get(FRIENDS)).json()['weakFormulaIds'] == keys
        for invalid in (['invented'], ['m-int-15', 'm-int-15']):
            assert (await client.put(WEAK, json={'formulaIds': invalid})).status_code == 400
        assert (await client.put(WEAK, json={'formulaIds': []})).status_code == 204
        assert (await peer.get(invitation)).json()['commonFormulaIds'] == []
        async with sessionmaker() as session:
            other = (await session.scalars(select(WeakSelection))).one()
            assert other.user_id == UUID(bob['uid']) and other.formula_ids == keys[1:]
        assert (await client.delete(target)).status_code == 204
        assert (await peer.get(invitation)).status_code == 404
        assert (await client.get(target)).status_code == 404
        async with sessionmaker() as session:
            assert await session.scalar(select(Friendship)) is None


async def test_crossed_invitations_create_one_pending_request_not_implicit_consent(
    app: FastAPI, client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    alice = await register(client, 'alice')
    async with make_client(app) as peer:
        bob = await register(peer, 'bob')
        responses = await asyncio.gather(
            client.post(FRIENDS, json={'username': 'bob'}), peer.post(FRIENDS, json={'username': 'alice'})
        )
        assert sorted(response.status_code for response in responses) == [204, 409]
        async with sessionmaker() as session:
            row = (await session.scalars(select(Friendship))).one()
            assert row.first_id < row.second_id and not row.accepted
        assert (await client.delete(f'{FRIENDS}/{bob["uid"]}')).status_code == 204
        assert (await peer.delete(f'{FRIENDS}/{alice["uid"]}')).status_code == 404
