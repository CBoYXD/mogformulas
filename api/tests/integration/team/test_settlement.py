"""Real sockets and real transaction rollback, including a retry from a second seat."""

import psycopg
import pytest
from sqlalchemy.engine import make_url
from starlette.testclient import TestClient

from src.core import team as c
from tests.integration.competition.game_client import Clock, create, player, query, start, submit
from tests.integration.competition.game_client import battle_clock as battle_clock
from tests.integration.locks import wait_for_write_lock
from tests.integration.team.socket_client import hello, open_socket, read_battle, read_frame
from tests.integration.team.socket_client import socket_client as socket_client

COUNTS = """
    SELECT (SELECT count(*) FROM team_matches),
           (SELECT count(*) FROM team_match_participants),
           (SELECT count(*) FROM online_ratings),
           (SELECT count(*) FROM duel_details),
           (SELECT count(*) FROM duel_answers),
           (SELECT count(*) FROM duel_recordings)
"""
RATINGS = """
    SELECT r.callsign, r.matches_played, r.wins, r.rating_points, r.total_online_score,
           p.rating_delta, p.rating_after
    FROM online_ratings AS r JOIN team_match_participants AS p ON p.user_id = r.user_id
    ORDER BY r.callsign
"""


def test_archive_timeout_rolls_back_then_both_players_retry_one_commit(
    client: TestClient, clock: Clock, database_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    alice, bob = player(client, 'alice'), player(client, 'bob')
    url = make_url(database_url).set(drivername='postgresql').render_as_string(hide_password=False)
    with (
        open_socket(client, alice.token) as host,
        open_socket(client, bob.token) as visitor,
        psycopg.connect(url) as blocker,
    ):
        hello(host)
        hello(visitor)
        room = create(host, topic='trigonometry')
        live = start(host, visitor, room['roomCode'])
        for index in range(8):
            prompt = live['round']
            assert prompt['index'] == index
            clock.step(800)
            submit(host, prompt, correct=True)
            submit(visitor, prompt, correct=False)
            for socket in (host, visitor):
                reveal = read_battle(socket, lambda s: s['round']['revealed'])
                assert reveal['round']['index'] == index
            if index < 7:
                clock.step(c.REVEAL_MS)
                live = read_battle(host)
                assert read_battle(visitor)['round'] == live['round']

        # The archive is inserted after the ratings and participant rows have been flushed.
        # Only change the operation deadline, leaving the real SQL and rollback path intact.
        with monkeypatch.context() as deadlines:
            deadlines.setattr(c, 'SETTLE_TIMEOUT_MS', 2000)
            blocker.execute('LOCK TABLE duel_details IN SHARE MODE')
            clock.step(c.REVEAL_MS)
            wait_for_write_lock(blocker, 'duel_details')
            for socket in (host, visitor):
                assert read_battle(socket)['status'] == 'settling'
                failed = read_battle(socket)
                assert failed['status'] == 'failed' and failed['result'] is None
            blocker.rollback()
        assert query(database_url, COUNTS) == [(0, 0, 0, 0, 0, 0)]
        assert alice.get('/season')['board'] == []

        # Make the first retry genuinely pending while the other request runs.
        blocker.execute('LOCK TABLE team_matches IN SHARE MODE')
        host.send_json({'type': 'retry_settlement'})
        assert read_battle(host)['status'] == 'settling'
        assert read_battle(visitor)['status'] == 'settling'
        wait_for_write_lock(blocker, 'team_matches')
        visitor.send_json({'type': 'retry_settlement'})
        assert read_frame(visitor, 'error')['code'] == 'not_failed'
        blocker.rollback()
        for socket in (host, visitor):
            finished = read_battle(socket)
            assert finished['status'] == 'finished'
            assert finished['result']['winnerTeamId'] == 'alpha'
            assert len(finished['reviews']) == 8

    expected = [('Alice', 1, 1, 1013, 800, 13, 1013), ('Bob', 1, 0, 987, 0, -13, 987)]
    assert query(database_url, RATINGS) == expected
    with open_socket(client, bob.token) as returning:
        hello(returning)
        returning.send_json({'type': 'resume', 'roomCode': room['roomCode'], 'seed': room['seed']})
        stored = read_battle(returning)
        assert stored['status'] == 'finished' and stored['result'] == finished['result']
        returning.send_json({'type': 'retry_settlement'})
        assert read_frame(returning, 'error')['code'] == 'not_in_room'
    assert bob.get('/season')['me']['matches'] == 1
    assert alice.get('/season')['me']['points'] == 1013
    assert query(database_url, RATINGS) == expected
    assert query(database_url, COUNTS) == [(1, 2, 2, 1, 16, 2)]
