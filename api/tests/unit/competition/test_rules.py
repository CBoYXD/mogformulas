"""Exercises, protocol and streaks independent of HTTP and storage."""

import json
import random
from datetime import datetime
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest

from src.api.team_protocol import ProtocolError, parse_client_message
from src.core import team as c
from src.schemas.competition import Encounter
from src.schemas.team import CustomRoom, WeaknessRoom
from src.schemas.team_commands import CreateRoom
from src.services.competition.comparison import totals
from src.services.team import service
from src.services.team.catalog import CATALOG, exercise
from src.services.team.domain import Profile
from src.services.team.store import Store

KYIV = ZoneInfo('Europe/Kyiv')


def test_head_to_head_streaks_are_chronological_and_draws_reset_both() -> None:
    oldest_first = [
        Encounter(
            played_at=datetime(2026, 6, day, tzinfo=KYIV),
            mode='classic',
            format='duel',
            topic='geometry',
            my_score=own,
            their_score=other,
            delta=0,
        )
        for day, (own, other) in enumerate(((1, 0), (2, 0), (0, 1), (0, 1), (1, 1), (1, 0)), 1)
    ]
    mine, theirs, draws = totals(oldest_first[::-1])
    assert (mine.wins, mine.streak, mine.best_streak) == (3, 1, 2)
    assert (theirs.wins, theirs.streak, theirs.best_streak) == (2, 0, 2)
    assert draws == 1


def test_all_catalog_entries_can_be_played_with_four_distinct_options() -> None:
    rng = random.Random(9001)
    for key in CATALOG:
        card = exercise(key, rng)
        assert card.formula_id == key and card.stem.strip()
        assert card.topic in {'trigonometry', 'integrals', 'geometry', 'algebra', 'physics'}
        assert 0 <= card.correct < 4 and len(set(card.options)) == 4
        assert all(option.startswith('$') and option.endswith('$') for option in card.options)


def test_largest_custom_room_fits_the_existing_ws_frame_limit() -> None:
    longest = sorted(CATALOG, key=len, reverse=True)[:25]
    message = {
        'type': 'create_room',
        'format': 'duel',
        'mode': 'classic',
        'topic': 'formulas',
        'difficulty': 'medium',
        'settings': {'kind': 'custom', 'rounds': 25, 'seconds': 120, 'formulaIds': longest},
    }
    frame = json.dumps(message)
    assert len(frame.encode()) < c.MAX_CLIENT_MESSAGE_BYTES == 2048
    parsed = parse_client_message(frame)
    assert isinstance(parsed, CreateRoom) and isinstance(parsed.settings, CustomRoom)
    assert parsed.settings.formula_ids == longest
    uid = uuid4()
    parsed = parse_client_message(
        json.dumps(
            {
                **message,
                'settings': {'kind': 'weakness', 'rounds': 1, 'seconds': 5, 'friendId': str(uid)},
            }
        )
    )
    assert isinstance(parsed, CreateRoom) and isinstance(parsed.settings, WeaknessRoom)
    assert parsed.settings.friend_id == uid


@pytest.mark.parametrize(
    'override',
    [
        {'seconds': True},
        {'seconds': 4},
        {'seconds': 121},
        {'seconds': '15'},
        {'rounds': False},
        {'rounds': 0},
        {'rounds': 26},
        {'rounds': 2.5},
        {'ranked': True},
        {'formulaIds': []},
        {'formulaIds': [5]},
        {'formulaIds': ['m-fsu-1'] * 26},
        {'friendId': str(uuid4())},
        {'kind': 'ghost'},
    ],
)
def test_malformed_room_options_do_not_reach_the_game(override: dict[str, object]) -> None:
    options = {'kind': 'custom', 'seconds': 5, 'rounds': 1, 'formulaIds': ['m-fsu-1'], **override}
    with pytest.raises(ProtocolError) as refusal:
        parse_client_message(json.dumps({'type': 'create_room', 'format': 'duel', 'settings': options}))
    assert refusal.value.code == 'bad_settings'


def test_practice_cannot_modify_queue_rules_or_play_ghosts() -> None:
    settings = {'kind': 'custom', 'seconds': 5, 'rounds': 1, 'formulaIds': ['m-fsu-1']}
    for packet in (
        {'type': 'create_room', 'format': 'blitz', 'settings': settings},
        {'type': 'create_room', 'format': 'battle', 'settings': settings},
        {'type': 'queue_join', 'format': 'duel', 'settings': settings},
        {'type': 'play_ghost', 'recordingId': str(uuid4())},
    ):
        with pytest.raises(ProtocolError):
            parse_client_message(json.dumps(packet))


def test_late_release_cannot_evict_a_reused_room_code() -> None:
    store = Store()
    original = service.create_room(store, Profile.for_player('old', 'Старий', 1000), 'duel', 1000)
    service.leave(store, 'old', 1000)
    assert service.release(store, original)
    newer = service.create_room(store, Profile.for_player('new', 'Новий', 1000), 'duel', 1001)
    original.room_code = newer.room_code
    assert service.release(store, original) is None
    assert store.match_for('new') is newer
