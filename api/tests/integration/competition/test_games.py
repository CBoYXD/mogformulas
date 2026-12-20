"""Real HTTP and WS lifecycles with PostgreSQL readback. The only substituted dependency is time."""

import json
from typing import Any

from starlette.testclient import TestClient

from src.core import team as c
from tests.integration.competition.game_client import (
    QUESTIONS,
    Clock,
    Player,
    create,
    friends,
    player,
    query,
    start,
    submit,
)
from tests.integration.competition.game_client import (
    battle_clock as battle_clock,
)
from tests.integration.team.socket_client import (
    hello,
    open_socket,
    read_battle,
    read_frame,
)
from tests.integration.team.socket_client import (
    socket_client as socket_client,
)


def test_custom_duel_restores_its_private_pick_and_writes_practice_but_no_elo(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    a, b = friends(client)
    settings = {'kind': 'custom', 'seconds': 7, 'rounds': 1, 'formulaIds': ['m-fsu-1']}
    with open_socket(client, a.token) as host:
        hello(host)
        command = {'type': 'create_room', 'format': 'duel', 'mode': 'classic'}
        for ids in (['m-fsu-1', 'm-fsu-1'], ['unknown']):
            host.send_json({**command, 'settings': {**settings, 'formulaIds': ids}})
            assert read_frame(host, 'error')['code'] == 'bad_formulas'
        host.send_json({**command, 'settings': {**settings, 'rounds': 2}})
        assert read_frame(host, 'error')['code'] == 'bad_rounds'
        waiting = create(host, settings=settings)
        assert waiting['settings'] == {**settings, 'ranked': False}
        code = waiting['roomCode']
        with open_socket(client, b.token) as visitor:
            hello(visitor)
            live = start(host, visitor, code)
            prompt = live['round']
            assert prompt['total'] == 1 and prompt['deadlineInMs'] == 7000
            assert QUESTIONS[prompt['stem']].formula_id == 'm-fsu-1'
            assert not live['eloMultiplier']
            visitor.send_json({'type': 'use_hint', 'roundId': prompt['id']})
            assert read_frame(visitor, 'error')['code'] == 'hint_unavailable'
            clock.step(650)
            pick = submit(visitor, prompt, correct=False)
            private = read_battle(visitor)
            assert private['round']['myChoiceId'] == pick['choiceId']
            public = read_battle(host)
            assert public['round']['myChoiceId'] is None and public['reviews'] == []
            assert public['round']['seatAnswers'][1]['correct'] is None
        read_battle(host, lambda s: not s['seats'][1]['connected'])
        clock.step(150)
        with open_socket(client, b.token) as resumed:
            hello(resumed)
            recovered = read_battle(resumed)
            assert recovered['round']['id'] == prompt['id']
            assert recovered['round']['deadlineInMs'] == 6200
            assert recovered['round']['myChoiceId'] == pick['choiceId']
            resumed.send_json(pick)
            assert read_frame(resumed, 'error')['code'] == 'already_answered'
            submit(host, prompt, correct=True)
            assert read_battle(resumed)['round']['revealed']
            clock.step(c.REVEAL_MS)
            final = read_battle(host, lambda s: s['status'] == 'finished')
            assert [row['ratingDelta'] for row in final['result']['seats']] == [0, 0]
            assert final['reviews'][0]['elapsedMs'] == 800
            assert read_battle(resumed, lambda s: s['status'] == 'finished')['reviews'][0]['elapsedMs'] == 650
    with open_socket(client, a.token) as restored:
        hello(restored)
        restored.send_json({'type': 'resume', 'roomCode': code, 'seed': waiting['seed']})
        stored = read_battle(restored)
        assert stored['settings'] == waiting['settings'] and stored['status'] == 'finished'

    pair = a.get(f'/friends/{b.uid}')
    assert pair['me'] == {'wins': 1, 'streak': 1, 'bestStreak': 1}
    assert pair['history'][0]['mode'] == 'custom' and pair['history'][0]['delta'] == 0
    assert pair['topics'] == [
        {'topic': 'algebra', 'mine': {'answered': 1, 'correct': 1}, 'theirs': {'answered': 1, 'correct': 0}}
    ]
    history = a.get('/history')['matches']
    assert len(history) == 1 and history[0]['delta'] is None
    detail = a.get(f'/history/{history[0]["id"]}')
    assert detail['delta'] is None
    assert query(database_url, 'SELECT count(*) FROM online_ratings') == [(0,)]
    assert query(
        database_url, 'SELECT choice IS NOT NULL, correct, elapsed_ms FROM duel_answers ORDER BY elapsed_ms'
    ) == [(True, False, 650), (True, True, 800)]
    assert query(database_url, 'SELECT count(*) FROM team_match_participants') == [(2,)]


def test_weak_room_rechecks_consent_and_uses_only_the_intersection(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    a, b = friends(client)
    outsider = player(client, 'outsider')
    a.call('PUT', '/weaknesses', {'formulaIds': ['m-fsu-2', 'm-fsu-1']})
    b.call('PUT', '/weaknesses', {'formulaIds': ['m-fsu-1', 'm-int-15']})
    settings = {'kind': 'weakness', 'seconds': 5, 'rounds': 1, 'friendId': b.uid}
    with (
        open_socket(client, a.token) as host,
        open_socket(client, b.token) as guest,
        open_socket(client, outsider.token) as other,
    ):
        for ws in (host, guest, other):
            hello(ws)
        host.send_json({'type': 'create_room', 'format': 'duel', 'settings': {**settings, 'rounds': 2}})
        assert read_frame(host, 'error')['code'] == 'few_weaknesses'
        waiting = create(host, settings=settings)
        assert waiting['settings']['formulaIds'] == ['m-fsu-1']
        assert b.uid not in json.dumps(waiting)
        join = {'type': 'join_room', 'roomCode': waiting['roomCode']}
        other.send_json(join)
        assert read_frame(other, 'error')['code'] == 'not_joinable'
        b.call('PUT', '/weaknesses', {'formulaIds': []})
        guest.send_json(join)
        assert read_frame(guest, 'error')['code'] == 'stale_topics'
        b.call('PUT', '/weaknesses', {'formulaIds': ['m-fsu-1']})
        b.call('DELETE', f'/friends/{a.uid}')
        guest.send_json(join)
        assert read_frame(guest, 'error')['code'] == 'friend_required'
        a.call('POST', '/friends', {'username': 'bob'})
        b.call('POST', f'/friends/{a.uid}/accept')
        live = start(host, guest, waiting['roomCode'])
        assert QUESTIONS[live['round']['stem']].formula_id == 'm-fsu-1'
        clock.step(5000)
        expired = read_battle(guest)
        assert expired['round']['revealed'] and all(
            pick['points'] == 0 for pick in expired['round']['seatAnswers']
        )
        clock.step(c.REVEAL_MS)
        end = read_battle(host, lambda state: state['status'] == 'finished')
        assert end['result']['winnerTeamId'] is None
    assert query(database_url, 'SELECT count(*) FROM duel_answers WHERE choice IS NULL') == [(2,)]
    assert a.get(f'/friends/{b.uid}')['draws'] == 1


def _classic_game(client: TestClient, a: Player, b: Player, clock: Clock) -> list[dict[str, Any]]:
    original = []
    with open_socket(client, a.token) as host, open_socket(client, b.token) as guest:
        hello(host)
        hello(guest)
        room = create(host, topic='trigonometry')
        assert 'settings' not in room
        live = start(host, guest, room['roomCode'])
        for index in range(8):
            prompt = live['round']
            assert prompt['index'] == index
            original.append(prompt)
            if index != 7:
                clock.step(420 + index)
                submit(host, prompt, correct=index != 0)
                read_battle(guest, lambda frame: frame['round']['seatAnswers'][0]['answered'])
            submit(guest, prompt, correct=False)
            read_battle(host, lambda frame: frame['round']['seatAnswers'][1]['answered'])
            if index == 7:
                clock.step(15000)
            read_battle(guest, lambda frame: frame['round']['revealed'])
            clock.step(c.REVEAL_MS)
            if index != 7:
                live = read_battle(
                    host, lambda frame, expected=index + 1: frame['round']['index'] == expected
                )
        final = read_battle(host, lambda frame: frame['status'] == 'finished')
        assert final['seats'][0]['score'] == 600 and final['seats'][1]['score'] == 0
        assert [r['elapsedMs'] for r in final['reviews']] == [*range(420, 427), 15000]
        assert final['reviews'][-1]['given'] is None
        read_battle(guest, lambda frame: frame['status'] == 'finished')
    return original


def test_classic_personal_history_and_head_to_head_comparison(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    a, b = friends(client)
    original = _classic_game(client, a, b, clock)
    pair = b.get(f'/friends/{a.uid}')
    assert pair['topics'] == [
        {
            'topic': 'trigonometry',
            'mine': {'answered': 8, 'correct': 0},
            'theirs': {'answered': 8, 'correct': 6},
        }
    ]
    assert set(pair['commonFormulaIds']) == {
        QUESTIONS[original[0]['stem']].formula_id,
        QUESTIONS[original[-1]['stem']].formula_id,
    }
    assert pair['them'] == {'wins': 1, 'streak': 1, 'bestStreak': 1}
    assert pair['history'][0]['delta'] == -13
    history = b.get('/history')['matches']
    assert len(history) == 1 and history[0]['mistakes'] == 8 and history[0]['hasDetail']
    detail = b.get(f'/history/{history[0]["id"]}')
    assert len(detail['rounds']) == 8
    assert query(database_url, 'SELECT count(*) FROM team_matches') == [(1,)]
    assert query(database_url, 'SELECT count(*) FROM duel_answers') == [(16,)]
    assert query(
        database_url, 'SELECT matches_played, rating_points FROM online_ratings ORDER BY rating_points'
    ) == [(1, 987), (1, 1013)]


def test_reconnecting_in_a_weak_lobby_rechecks_consent_before_playing(client: TestClient) -> None:
    a, b = friends(client)
    for participant in (a, b):
        participant.call('PUT', '/weaknesses', {'formulaIds': ['m-fsu-1']})
    settings = {'kind': 'weakness', 'seconds': 5, 'rounds': 1, 'friendId': b.uid}
    with open_socket(client, b.token) as guest:
        hello(guest)
        with open_socket(client, a.token) as host:
            hello(host)
            waiting = create(host, settings=settings)
            guest.send_json({'type': 'join_room', 'roomCode': waiting['roomCode']})
            read_battle(guest)
            host.send_json({'type': 'set_ready', 'ready': True})
            read_battle(guest, lambda s: s['seats'][0]['ready'])
        disconnected = read_battle(guest, lambda s: not s['seats'][0]['connected'])
        assert not disconnected['seats'][0]['ready']
        with open_socket(client, a.token) as returning:
            hello(returning)
            assert not read_battle(returning)['seats'][0]['ready']
            guest.send_json({'type': 'set_ready', 'ready': True})
            read_battle(returning, lambda s: s['seats'][1]['ready'])
            b.call('DELETE', f'/friends/{a.uid}')
            returning.send_json({'type': 'set_ready', 'ready': True})
            assert read_frame(returning, 'error')['code'] == 'friend_required'
            returning.send_json({'type': 'leave_room'})
            assert read_battle(guest, lambda s: s['status'] == 'cancelled')['cancelReason'] == 'player_left'
