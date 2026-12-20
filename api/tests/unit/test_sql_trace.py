"""Characterize the optional SQL report without opening a database or invoking an endpoint."""

import asyncio
import json
from pathlib import Path
from types import FrameType, SimpleNamespace
from typing import cast

from sqlalchemy import select, text

from src.database import Base
from tests.sql_trace import Origin, Query, Trace, _tables

LOOKUP = Query('WS /ws/team', 'factory', 'command', 'SELECT', ('online_ratings', 'sessions', 'users'))


def test_identifies_mapped_tables_in_a_join_but_not_in_literal_text() -> None:
    users, sessions = Base.metadata.tables['users'], Base.metadata.tables['sessions']
    lookup = select(users.c.id).join(sessions)
    assert _tables(SimpleNamespace(compiled=lookup.compile())) == ('sessions', 'users')
    assert _tables(SimpleNamespace(compiled=text("SELECT 'FROM users'").compile())) == ()
    assert _tables(SimpleNamespace(compiled=None)) == ()


def test_registration_lookups_setup_and_unmapped_sql_do_not_raise_the_primary_count(tmp_path: Path) -> None:
    trace = Trace()
    trace.evidence = {
        'register': {Query('POST /api/auth/register', 'factory', 'http', 'INSERT', ('users',))},
        'joined': {LOOKUP},
        'logout': {Query('POST /api/auth/logout', 'factory', 'http', 'DELETE', ('sessions',))},
        'ping': {Query('GET /health', 'factory', 'http', 'SELECT', ())},
        'tests/users/profile': {
            Query('POST /api/ratings/offline', 'fixture', 'http', 'INSERT', ('offline_ratings',)),
            Query('PUT /api/users/me', 'fixture', 'http', 'SELECT', ('sessions', 'users')),
        },
        'tests/leaderboards/place': {
            Query('POST /api/ratings/offline', 'factory', 'http', 'INSERT', ('offline_ratings',))
        },
        'tests/assistant/setup': {
            Query('POST /api/ratings/minute/start', 'factory', 'http', 'INSERT', ('ranked_minutes',)),
            Query('POST /api/ratings/minute/answer', 'factory', 'http', 'UPDATE', ('ranked_minutes',)),
            Query('GET /api/ratings/minute', 'factory', 'http', 'SELECT', ('ranked_minutes',)),
        },
        'failed': {Query('PUT /api/users/me', 'factory', 'http', 'UPDATE', ('users',))},
    }
    trace.passed = set(trace.evidence) - {'failed'}
    trace.report(tmp_path / 'report.json')
    report = json.loads((tmp_path / 'report.json').read_text())
    assert report['passed'] == 7
    assert report['either'] == report['factory'] == 0
    assert report['legacy']['either'] == 5
    assert report['legacy_only'] == {
        'joined': ['auth_lookup'],
        'logout': ['auth_endpoint'],
        'ping': ['unmapped'],
        'tests/users/profile': ['auth_lookup', 'setup'],
        'tests/assistant/setup': ['setup'],
    }
    assert set(report['excluded']['registration']) == {'register'}


def test_mixed_tests_count_once_and_only_include_actual_match_operations(tmp_path: Path) -> None:
    trace = Trace()
    trace.passed = {'both', 'ws', 'seed-only', 'commit-only'}
    trace.commits.update(('ws', 'seed-only', 'commit-only', 'failed'))
    preparation = Query('POST /api/competition/friends', 'factory', 'http', 'INSERT', ('friendships',))
    share = Query(
        'PUT /api/competition/recordings/{recording_id}', 'factory', 'http', 'UPDATE', ('duel_recordings',)
    )
    match = Query('WS /ws/team', 'factory', 'settlement', 'INSERT', ('team_matches',))
    trace.evidence = {
        'seed-only': {LOOKUP, preparation, match, share},
        'ws': {LOOKUP, preparation, match},
        'both': {
            LOOKUP,
            preparation,
            share,
            match,
            Query('GET /api/competition/season', 'factory', 'http', 'SELECT', ('team_matches',)),
            Query('WS /ws/team', 'factory', 'resume', 'SELECT', ('team_match_participants',)),
        },
    }
    trace.report(tmp_path / 'report.json')
    report = json.loads((tmp_path / 'report.json').read_text())
    assert report['either'] == report['factory'] == report['ws'] == 2
    assert report['http'] == 1 and report['legacy']['http'] == 3
    assert report['tests']['ws'] == {'WS /ws/team': ['factory INSERT']}
    assert report['legacy']['tests']['ws']['WS /ws/team'] == ['factory SELECT']
    assert set(report['socket_phases']['lookup']) == {'ws', 'both', 'seed-only'}
    assert set(report['socket_phases']['resume']) == {'both'}
    assert set(report['socket_phases']['settlement']) == {'ws', 'both'}
    assert set(report['socket_phases']['setup_settlement']) == {'seed-only'}
    assert report['settlement_commits'] == {'ws': 1, 'commit-only': 1}
    assert report['setup_settlement_commits'] == {'seed-only': 1}


async def test_only_the_same_test_and_same_hub_inherit_socket_evidence() -> None:
    trace = Trace()
    trace.test = 'active'
    hub = object()
    origin = Origin(trace.test, 'WS /ws/team', 'factory', id(hub))

    async def task(owner: object) -> tuple[Origin, str] | None:
        frame = SimpleNamespace(
            f_code=SimpleNamespace(co_name='_settle'),
            f_globals={'__name__': 'src.services.team.hub'},
            f_locals={'self': owner},
            f_back=None,
        )
        return trace._origin(cast(FrameType, frame))

    assert await task(hub) is None
    token = trace.socket.set(origin)
    try:
        child = asyncio.create_task(task(hub))
        assert await task(object()) is None
        assert trace._origin(None) is None
    finally:
        trace.socket.reset(token)
    assert await child == (origin, 'settlement')
    trace.test = 'next'
    token = trace.socket.set(origin)
    try:
        assert await task(hub) is None
    finally:
        trace.socket.reset(token)
