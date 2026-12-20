"""Treasure over the real ASGI app. Observe one wallet of points, both ratings and two resumptions."""

from starlette.testclient import TestClient

from src.core import team as c
from tests.integration.competition.game_client import Clock, create, player, query, submit
from tests.integration.competition.game_client import battle_clock as battle_clock
from tests.integration.team.socket_client import hello, open_socket, read_battle, read_frame
from tests.integration.team.socket_client import socket_client as socket_client

SCORES = """
    SELECT r.callsign, r.matches_played, r.total_online_score, r.rating_points, p.rating_delta,
           d.mode, d.topic, d.seconds, d.prompts IS NULL
    FROM online_ratings r JOIN team_match_participants p ON r.user_id = p.user_id
    JOIN duel_details d ON d.match_id = p.match_id ORDER BY r.callsign
"""


def test_one_treasure_wave_is_private_resumable_and_settled_once(
    client: TestClient, clock: Clock, database_url: str
) -> None:
    alice, bob = player(client, 'alice'), player(client, 'bob')
    with open_socket(client, bob.token) as viewer:
        hello(viewer)
        with open_socket(client, alice.token) as host:
            hello(host)
            room = create(host, topic='trigonometry', mode='treasure', difficulty='hard')
            viewer.send_json({'type': 'join_room', 'roomCode': room['roomCode']})
            read_battle(viewer)
            for ws in (host, viewer):
                ws.send_json({'type': 'set_ready', 'ready': True})
            start = clock.now
            play = read_battle(host, lambda state: state['status'] == 'playing')
            other = read_battle(viewer, lambda state: state['status'] == 'playing')
            assert other['round']['id'] != play['round']['id']
            # Choose by the reviewed curriculum, without reading Hub, the seed or a private answer key.
            for i in range(3):
                prompt = play['round']
                assert not prompt['revealed'] and prompt['index'] == i
                clock.step(300)
                submit(host, prompt, correct=True)
                reveal = read_battle(host)
                assert reveal['treasure']['progress'] == i + 1
                assert reveal['round']['deadlineInMs'] == 450
                clock.step(450)
                play = read_battle(host)
            wave = play['treasure']['wave']
            coin = wave['drops'][0]
            assert coin['kind'] == 'coin' and play['round'] is None
            take = {'type': 'collect_loot', 'waveId': wave['id'], 'dropId': coin['id']}
            host.send_json(take)
            assert read_battle(host)['treasure']['wave']['taken'] == [coin['id']]
            public = read_battle(viewer, lambda state: state['teams'][0]['score'] == 10)
            assert not public['treasure']['wave'] and public['round']['id'] == other['round']['id']
            viewer.send_json(take)
            assert read_frame(viewer, 'error')['code'] == 'stale_wave'
        read_battle(viewer, lambda state: not state['seats'][0]['connected'])
        clock.step(200)
        with open_socket(client, alice.token) as after:
            hello(after)
            restored = read_battle(after)
            assert restored['treasure']['wave']['id'] == wave['id']
            assert restored['treasure']['wave']['taken'] == [coin['id']]
            after.send_json(take)
            assert read_frame(after, 'error')['code'] == 'loot_unavailable'
            clock.step(start + c.TREASURE_MS - clock.now)
            for ws in (after, viewer):
                pending = read_battle(ws, lambda state: state['status'] == 'settling')
                assert pending['treasure']['done']
                finished = read_battle(ws)
                assert finished['status'] == 'finished'
                assert len(finished['reviews']) == (3 if ws is after else 0)
                assert [s['ratingDelta'] for s in finished['result']['seats']] == [15, -15]
    expected = [
        ('Alice', 1, 10, 1015, 15, 'treasure', 'trigonometry', 120, True),
        ('Bob', 1, 0, 985, -15, 'treasure', 'trigonometry', 120, True),
    ]
    assert query(database_url, SCORES) == expected
    for owner in (alice, bob):
        with open_socket(client, owner.token) as returning:
            hello(returning)
            returning.send_json({'type': 'resume', 'roomCode': room['roomCode'], 'seed': room['seed']})
            saved = read_battle(returning)
            assert saved['result'] == finished['result'] and saved['mode'] == 'treasure'
        assert owner.get('/season')['me']['matches'] == 1
        assert owner.get('/recordings')['recordings'] == []
    assert query(database_url, SCORES) == expected
    assert query(database_url, 'SELECT correct, elapsed_ms FROM duel_answers') == [(True, 300)] * 3
