"""Both clients pass the initial availability lookup. PostgreSQL decides which signup wins."""

import asyncio
from uuid import UUID

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.users import User, UserSession
from src.services.auth.service import SESSION_COOKIE, hash_token
from tests.helpers import PASSWORD, make_client
from tests.integration.locks import wait_for_blocked_requests


async def test_case_insensitive_registration_race_commits_one_account_and_one_session(
    app: FastAPI, client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    async with make_client(app) as other:
        clients = [client, other]
        async with asyncio.TaskGroup() as group, sessionmaker() as holder:
            # SHARE allows the pre-checks to run but neither INSERT can finish yet.
            await holder.execute(text('LOCK TABLE users IN SHARE MODE'))
            attempts = [
                group.create_task(
                    tab.post(
                        '/api/auth/register',
                        json={'username': name, 'password': PASSWORD, 'callsign': callsign},
                    )
                )
                for tab, name, callsign in [(client, 'Shared', 'Ліна'), (other, 'shared', 'Леся')]
            ]
            await wait_for_blocked_requests(holder, count=2)
            await holder.rollback()
        results = [task.result() for task in attempts]
        statuses = [reply.status_code for reply in results]
        assert sorted(statuses) == [201, 409]
        winner, loser = statuses.index(201), statuses.index(409)
        assert results[loser].json() == {'error': 'Цей логін уже зайнятий'}
        assert SESSION_COOKIE not in clients[loser].cookies
        assert (await clients[loser].get('/api/auth/me')).status_code == 401
        saved = (await clients[winner].get('/api/auth/me')).json()
        assert saved == results[winner].json()
        async with sessionmaker() as db:
            user = (await db.scalars(select(User))).one()
            session = (await db.scalars(select(UserSession))).one()
            assert session.user_id == user.id == UUID(saved['uid'])
            assert session.token_hash == hash_token(clients[winner].cookies[SESSION_COOKIE])
            assert user.username == 'shared' and user.callsign == saved['callsign']
