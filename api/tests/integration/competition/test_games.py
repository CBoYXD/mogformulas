"""Real HTTP and WS lifecycles with PostgreSQL readback. The only substituted dependency is time."""

import json
from typing import Any

from starlette.testclient import TestClient, WebSocketTestSession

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

    assert a.get('/season')['board'] == [] and a.get('/recordings')['recordings'] == []
    pair = a.get(f'/friends/{b.uid}')
    assert pair['me'] == {'wins': 1, 'streak': 1, 'bestStreak': 1}
    assert pair['history'][0]['mode'] == 'custom' and pair['history'][0]['delta'] == 0
    assert pair['topics'] == [
        {'topic': 'algebra', 'mine': {'answered': 1, 'correct': 1}, 'theirs': {'answered': 1, 'correct': 0}}
    ]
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


def _play_replay(
    ws: WebSocketTestSession,
    recording: str,
    original: list[dict[str, Any]],
    clock: Clock,
    observers: tuple[WebSocketTestSession, ...],
) -> None:
    ws.send_json({'type': 'play_ghost', 'recordingId': recording})
    for i, source in enumerate(original):
        live = read_battle(
            ws, lambda frame, expected=i: frame['status'] == 'playing' and frame['round']['index'] == expected
        )
        current = live['round']
        assert live['settings'] == {
            'kind': 'ghost',
            'seconds': 15,
            'rounds': 8,
            'ranked': False,
            'formulaIds': [],
        }
        assert current['id'] != source['id']
        assert current['stem'] == source['stem']
        assert [x['label'] for x in current['choices']] == [x['label'] for x in source['choices']]
        assert not current['seatAnswers'][1]['answered'] and current['correctChoiceId'] is None
        if i == 0:
            assert recording not in json.dumps(live)
            resume = {'type': 'resume', 'roomCode': live['roomCode'], 'seed': live['seed']}
            for observer in observers:
                observer.send_json(resume)
                foreign = read_battle(observer)
                assert foreign['cancelReason'] == 'lost' and not foreign['seats'] and not foreign['reviews']
            clock.step(420)
            hidden = read_battle(ws)['round']
            assert hidden['seatAnswers'][1] == {
                'seatIndex': 1,
                'answered': True,
                'correct': None,
                'points': None,
            }
            assert hidden['myChoiceId'] is None and hidden['correctChoiceId'] is None
            submit(ws, current, correct=True)
        else:
            submit(ws, current, correct=True)
            assert not read_battle(ws)['round']['revealed']
            clock.step(15000 if i == 7 else 420 + i)
        revealed = read_battle(ws)
        assert revealed['round']['revealed']
        assert revealed['round']['seatAnswers'][1]['correct'] == (0 < i < 7)
        assert revealed['seats'][1]['score'] == min(i, 6) * 100
        clock.step(c.REVEAL_MS)
    result = read_battle(ws, lambda frame: frame['status'] == 'finished')
    assert [seat['score'] for seat in result['result']['seats']] == [800, 600]
    assert all(not item['ratingDelta'] for item in result['result']['seats'])


def test_classic_season_personal_history_and_consent_controlled_real_time_replay(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    a, b = friends(client)
    outsider = player(client, 'outsider')
    original = _classic_game(client, a, b, clock)
    season = a.get('/season')
    assert (
        season['me']
        == season['board'][0]
        == {
            'place': 1,
            'callsign': 'Alice',
            'league': 'silver',
            'points': 1013,
            'wins': 1,
            'draws': 0,
            'losses': 0,
            'matches': 1,
            'isYou': True,
        }
    )
    assert b.get('/season')['me']['points'] == 987
    assert b.get('/season')['me']['league'] == 'bronze'
    assert a.get('/season?month=' + season['previousId'])['board'] == []
    assert a.uid not in json.dumps(season) and b.uid not in json.dumps(season)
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
    assert pair['history'][0]['delta'] == -13 and pair['recordings'] == []
    recording = a.get('/recordings')['recordings'][0]
    assert not recording['shared'] and recording['score'] == 600 and recording['rounds'] == 8
    rid = recording['id']
    play = {'type': 'play_ghost', 'recordingId': rid}
    path = f'/recordings/{rid}'
    b.call('PUT', path, {'shared': True}, status=404)
    with open_socket(client, b.token) as guest, open_socket(client, outsider.token) as stranger:
        hello(guest)
        hello(stranger)
        guest.send_json(play)
        assert read_frame(guest, 'error')['code'] == 'recording_unavailable'
        a.call('PUT', path, {'shared': True})
        assert b.get(f'/friends/{a.uid}')['recordings'] == [{**recording, 'shared': True}]
        stranger.send_json(play)
        assert read_frame(stranger, 'error')['code'] == 'recording_unavailable'
        with open_socket(client, a.token) as owner:
            hello(owner)
            owner.send_json(play)
            assert read_frame(owner, 'error')['code'] == 'recording_unavailable'
            room = create(owner)
            _play_replay(guest, rid, original, clock, (stranger, owner))
            owner.send_json({'type': 'resume', 'roomCode': room['roomCode'], 'seed': room['seed']})
            assert read_battle(owner)['status'] == 'waiting'
        a.call('PUT', path, {'shared': False})
        guest.send_json(play)
        assert read_frame(guest, 'error')['code'] == 'recording_unavailable'
        a.call('PUT', path, {'shared': True})
        a.call('DELETE', f'/friends/{b.uid}')
        guest.send_json(play)
        assert read_frame(guest, 'error')['code'] == 'recording_unavailable'
    assert query(database_url, 'SELECT count(*) FROM team_matches') == [(1,)]
    assert query(database_url, 'SELECT count(*) FROM duel_recordings') == [(2,)]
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


def test_corrupt_or_incomplete_private_tape_never_creates_a_ghost_seat(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    a, b = friends(client)
    _classic_game(client, a, b, clock)
    rid = a.get('/recordings')['recordings'][0]['id']
    a.call('PUT', f'/recordings/{rid}', {'shared': True})
    with open_socket(client, b.token) as guest:
        hello(guest)
        for mutation in (
            'UPDATE duel_answers SET elapsed_ms = 99999 WHERE ordinal = 0 RETURNING match_id',
            "UPDATE duel_details SET prompts=jsonb_set(prompts,'{0,correct}','99') RETURNING match_id",
            'DELETE FROM duel_answers WHERE ordinal = 1 RETURNING match_id',
        ):
            assert query(database_url, mutation)
            guest.send_json({'type': 'play_ghost', 'recordingId': rid})
            assert read_frame(guest, 'error')['code'] == 'recording_unavailable'
        assert create(guest)['status'] == 'waiting'
