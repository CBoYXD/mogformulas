"""The battle WebSocket through the real app: origin, hello, session checks, friend rooms and reconnect.

Each test runs one app (one hub, one store) on a TestClient, against the migrated harness database. Accounts
are created through the public register endpoint, so the session cookies are the real ones.
"""

import pytest
from starlette.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from src.services.auth.service import SESSION_COOKIE
from src.services.team.hub import Hub
from tests.integration.team.socket_client import (
    hello,
    open_socket,
    read_battle,
    read_frame,
    register,
    register_session,
)
from tests.integration.team.socket_client import (
    socket_client as socket_client,
)


def test_socket_from_a_foreign_origin_or_without_origin_is_refused(client: TestClient) -> None:
    with pytest.raises(WebSocketDisconnect):
        with open_socket(client, origin='https://evil.example'):
            pass
    with pytest.raises(WebSocketDisconnect):
        with open_socket(client, origin=None):
            pass


def test_hello_without_a_live_session_is_refused_and_closed(client: TestClient) -> None:
    with open_socket(client) as ws:
        ws.send_json({'type': 'hello'})
        error = ws.receive_json()
        assert error['type'] == 'error' and error['code'] == 'auth_required'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1008


def test_commands_before_hello_are_refused_but_keep_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        refused = ws.receive_json()
        assert refused['type'] == 'error' and refused['code'] == 'hello_required'
        hello(ws)  # the same socket still works once it has said hello


def test_oversized_frame_is_refused_and_closes_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_text('x' * 4096)
        error = ws.receive_json()
        assert error['code'] == 'message_too_large'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1009


def test_binary_frames_are_refused_with_bad_request(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_bytes(b'\x00\x01')
        assert ws.receive_json()['code'] == 'bad_request'
        hello(ws)


def test_logging_out_ends_the_session_on_an_open_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        response = client.post('/api/auth/logout', headers={'Cookie': f'{SESSION_COOKIE}={token}'})
        assert response.status_code == 204
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'error')['code'] == 'session_ended'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1008


def test_queue_join_and_leave_over_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        queued = read_frame(ws, 'queue', lambda frame: frame['queue'] is not None)
        assert queued['queue']['format'] == 'duel'
        assert queued['queue']['expiresInMs'] > 0
        ws.send_json({'type': 'queue_leave'})
        assert read_frame(ws, 'queue', lambda frame: frame['queue'] is None)['queue'] is None


def test_unknown_room_code_is_reported_as_not_found(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        ws.send_json({'type': 'join_room', 'roomCode': 'ZZZZZZ'})
        assert read_frame(ws, 'error')['code'] == 'not_found'


def test_friend_room_by_code_plays_a_round_over_real_sockets(client: TestClient) -> None:
    host_token = register(client, 'Господар')
    guest_token = register(client, 'Гість')
    with open_socket(client, host_token) as host, open_socket(client, guest_token) as guest:
        hello(host)
        hello(guest)
        host.send_json({'type': 'create_room', 'format': 'duel'})
        code = read_battle(host)['roomCode']

        guest.send_json({'type': 'join_room', 'roomCode': code.lower()})  # codes are case-insensitive
        assert len(read_battle(guest)['seats']) == 2

        host.send_json({'type': 'set_ready', 'ready': True})
        guest.send_json({'type': 'set_ready', 'ready': True})
        playing = read_battle(host, lambda battle: battle['status'] == 'playing')
        question = playing['round']
        assert question['correctChoiceId'] is None
        assert len(question['choices']) == 4

        host.send_json({'type': 'use_hint', 'roundId': question['id']})
        assisted = read_battle(host, lambda battle: battle['round']['excludedChoiceId'] is not None)
        excluded = assisted['round']['excludedChoiceId']
        assert excluded in {item['id'] for item in question['choices']}
        assert assisted['round']['correctChoiceId'] is None
        choice = next(item['id'] for item in question['choices'] if item['id'] != excluded)
        host.send_json({'type': 'submit_answer', 'roundId': question['id'], 'choiceId': choice})
        answered = read_battle(host, lambda battle: battle['round']['myChoiceId'] is not None)
        assert answered['round']['myChoiceId'] == choice

        host.send_json({'type': 'leave_room'})
        cancelled = read_battle(guest, lambda battle: battle['status'] == 'cancelled')
        assert cancelled['cancelReason'] == 'player_left'


def test_dropped_socket_keeps_the_seat_and_reconnect_resumes_it(client: TestClient) -> None:
    host_token = register(client, 'Господар')
    guest_token = register(client, 'Гість')
    with open_socket(client, guest_token) as guest:
        hello(guest)
        with open_socket(client, host_token) as host:
            hello(host)
            host.send_json({'type': 'create_room', 'format': 'duel'})
            created = read_battle(host)
            code, host_seat = created['roomCode'], created['youSeatIndex']
            guest.send_json({'type': 'join_room', 'roomCode': code})
            read_battle(guest)
        # The host's socket has closed; its seat is held for the reconnect grace.
        dark = read_battle(guest, lambda battle: any(not seat['connected'] for seat in battle['seats']))
        assert dark['status'] == 'waiting'

        with open_socket(client, host_token) as host_again:
            hello(host_again)
            resumed = read_battle(host_again)
            assert resumed['roomCode'] == code
            assert resumed['youSeatIndex'] == host_seat
        back = read_battle(guest, lambda battle: all(seat['connected'] for seat in battle['seats']))
        assert back['roomCode'] == code


def test_storage_failure_fails_one_command_closed_and_keeps_the_socket(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A database outage during a command must not drop the socket or change any battle state."""
    token = register(client, 'Тест')
    with open_socket(client, token) as ws:
        hello(ws)

        async def broken_lookup(self: Hub, token: str | None) -> None:
            raise RuntimeError('database is down')

        monkeypatch.setattr(Hub, 'account', broken_lookup)
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'error')['code'] == 'internal'

        monkeypatch.undo()
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'queue')['queue'] is not None


def test_storage_failure_during_hello_closes_with_a_retryable_code(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """An unverifiable session cannot restore a seat: close 1013 so the client reconnects."""
    token = register(client, 'Тест')
    with open_socket(client, token) as ws:

        async def broken_lookup(self: Hub, token: str | None) -> None:
            raise RuntimeError('database is down')

        monkeypatch.setattr(Hub, 'account', broken_lookup)
        ws.send_json({'type': 'hello'})
        assert read_frame(ws, 'error')['code'] == 'internal'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1013

    monkeypatch.undo()
    with open_socket(client, token) as retry:
        hello(retry)
        assert read_frame(retry, 'battle')['battle'] is None


def test_treasure_over_websockets_only_publishes_the_opponents_score(client: TestClient) -> None:
    host_token = register(client, 'Господар')
    guest_token = register(client, 'Гість')
    with open_socket(client, host_token) as host, open_socket(client, guest_token) as guest:
        hello(host)
        hello(guest)
        host.send_json({'type': 'create_room', 'format': 'duel', 'mode': 'treasure', 'topic': 'integrals'})
        code = read_battle(host)['roomCode']
        guest.send_json({'type': 'join_room', 'roomCode': code})
        read_battle(guest)
        host.send_json({'type': 'set_ready', 'ready': True})
        guest.send_json({'type': 'set_ready', 'ready': True})
        initial = read_battle(guest, lambda frame: frame['status'] == 'playing')
        opponent_question = initial['round']['id']
        # Only the test process reads the private answer key. Neither client receives it before reveal.
        match = client.app.state.hub.store.rooms[code].match
        for _ in range(3):
            frame = read_battle(
                host, lambda item: item['status'] == 'playing' and not item['round']['revealed']
            )
            question = frame['round']
            assert not question['correctChoiceId'] and question['id'] != opponent_question
            mine = match.treasure.players[match.host_id].round
            assert mine.id == question['id']
            host.send_json({'type': 'submit_answer', 'roundId': mine.id, 'choiceId': mine.correct_choice_id})
            reveal = read_battle(host)
            assert (
                reveal['round']['revealed'] and reveal['round']['correctChoiceId'] == mine.correct_choice_id
            )
        play = read_battle(host)
        wave = play['treasure']['wave']
        assert wave and len(wave['drops']) == 18 and not play['round']
        take = {'type': 'collect_loot', 'waveId': wave['id'], 'dropId': wave['drops'][0]['id']}
        host.send_json(take)
        collected = read_battle(host)
        assert collected['treasure']['wave']['taken'] == [take['dropId']]
        public = read_battle(guest, lambda item: item['teams'][0]['score'] == 10)
        assert public['round']['id'] == opponent_question and not public['treasure']['wave']
        assert public['treasure']['answered'] == 0
        host.send_json(take)
        assert read_frame(host, 'error')['code'] == 'loot_unavailable'
        guest.send_json({'type': 'leave_room'})
        assert read_battle(host)['status'] == 'cancelled'


def test_classic_queue_welcome_reveal_and_leave_order(client: TestClient) -> None:
    """Characterize the actual frame order and the information each old client receives."""
    first, second = register(client, 'Перший'), register(client, 'Другий')
    with open_socket(client, first) as a, open_socket(client, second) as b:
        for ws in (a, b):
            hello(ws)
            assert ws.receive_json() == {'type': 'battle', 'battle': None}
            assert ws.receive_json() == {'type': 'queue', 'queue': None}
        join = {'type': 'queue_join', 'format': 'duel', 'mode': 'classic'}
        a.send_json(join)
        assert a.receive_json()['queue']['mode'] == 'classic'
        b.send_json(join)
        for ws in (a, b):
            assert ws.receive_json()['battle']['status'] == 'waiting'
        a.send_json({'type': 'set_ready', 'ready': True})
        for ws in (a, b):
            assert ws.receive_json()['battle']['status'] == 'waiting'
        b.send_json({'type': 'set_ready', 'ready': True})
        opening = a.receive_json()['battle']
        prompt = opening['round']
        assert b.receive_json()['battle']['round']['id'] == prompt['id']
        assert prompt['total'] == 8 and prompt['index'] == 0 and prompt['correctChoiceId'] is None
        a.send_json({'type': 'use_hint', 'roundId': prompt['id']})
        assert a.receive_json()['code'] == 'hint_unavailable'
        answer = {'type': 'submit_answer', 'roundId': prompt['id'], 'choiceId': prompt['choices'][0]['id']}
        a.send_json(answer)
        assert a.receive_json()['battle']['round']['myChoiceId'] == answer['choiceId']
        remote = b.receive_json()['battle']
        assert remote['round']['myChoiceId'] is None and not remote['reviews']
        assert remote['round']['seatAnswers'][0] == {
            'seatIndex': 0,
            'answered': True,
            'correct': None,
            'points': None,
        }
        a.send_json(answer)
        assert a.receive_json()['code'] == 'already_answered'
        b.send_json(answer)
        for ws in (a, b):
            frame = ws.receive_json()['battle']
            shown = frame['round']
            assert shown['revealed'] and shown['myChoiceId'] == answer['choiceId']
            points = 100 if shown['correctChoiceId'] == answer['choiceId'] else 0
            assert [s['score'] for s in frame['seats']] == [points, points]
        a.send_json({'type': 'leave_room'})
        for ws in (a, b):
            assert ws.receive_json()['battle']['cancelReason'] == 'player_left'
        assert a.receive_json() == {'type': 'battle', 'battle': None}
        assert a.receive_json() == {'type': 'queue', 'queue': None}


def test_old_tab_cannot_replace_the_new_players_connection(client: TestClient) -> None:
    old, _ = register_session(client, 'Світлана')
    current, active = register_session(client, 'Вероніка')
    with open_socket(client, active) as newer:
        newer.send_json({'type': 'hello', 'expectedUid': current})
        assert newer.receive_json() == {'type': 'welcome', 'callsign': 'Вероніка'}
        with open_socket(client, active) as stale:
            stale.send_json({'type': 'hello', 'expectedUid': old})
            error = stale.receive_json()
            assert error['type'] == 'error' and error['code'] == 'session_ended'
            with pytest.raises(WebSocketDisconnect) as closed:
                stale.receive_json()
            assert closed.value.code == 1008
        newer.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(newer, 'queue', lambda f: f['queue'] is not None)['queue']['format'] == 'duel'
