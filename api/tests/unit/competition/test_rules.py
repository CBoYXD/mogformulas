"""Exercises, protocol, season periods and streaks independent of HTTP and storage."""

import json
import random
from datetime import UTC, datetime
from uuid import uuid4

import pytest

from src.api.team_protocol import ProtocolError, parse_client_message
from src.core import team as c
from src.schemas.competition import Encounter
from src.schemas.team import CustomRoom, WeaknessRoom
from src.schemas.team_commands import CreateRoom, PlayGhost
from src.services.competition.comparison import totals
from src.services.competition.season import KYIV, interval, league
from src.services.team import service
from src.services.team.catalog import CATALOG, exercise
from src.services.team.domain import Practice, PracticePlan, Profile, ReplayStep, Status
from src.services.team.store import Store
from src.services.team.views import battle_view


def test_months_are_local_half_open_intervals_including_daylight_saving() -> None:
    now = datetime(2026, 12, 31, 23, 59, tzinfo=KYIV)
    assert interval(None, now) == (datetime(2026, 12, 1, tzinfo=KYIV), datetime(2027, 1, 1, tzinfo=KYIV))
    start, end = interval('2026-03', now)
    assert start.astimezone(UTC) == datetime(2026, 2, 28, 22, tzinfo=UTC)
    assert end.astimezone(UTC) == datetime(2026, 3, 31, 21, tzinfo=UTC)
    assert interval('2024-02', now)[1] == datetime(2024, 3, 1, tzinfo=KYIV)


def test_league_thresholds_are_independent_of_lifetime_profile_tiers() -> None:
    for threshold, lower, upper in (
        (1000, 'bronze', 'silver'),
        (1100, 'silver', 'gold'),
        (1250, 'gold', 'diamond'),
        (1450, 'diamond', 'grandmaster'),
    ):
        assert league(threshold - 1) == lower
        assert league(threshold) == upper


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
    assert parse_client_message(json.dumps({'type': 'play_ghost', 'recordingId': str(uid)})) == PlayGhost(uid)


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


def test_practice_cannot_modify_queue_rules_or_supply_replay_answers() -> None:
    settings = {'kind': 'custom', 'seconds': 5, 'rounds': 1, 'formulaIds': ['m-fsu-1']}
    for packet in (
        {'type': 'create_room', 'format': 'race', 'settings': settings},
        {'type': 'create_room', 'format': 'duel', 'mode': 'treasure', 'settings': settings},
        {'type': 'queue_join', 'format': 'duel', 'settings': settings},
        {'type': 'play_ghost', 'recordingId': 'bogus'},
        {'type': 'play_ghost', 'recordingId': str(uuid4()), 'answers': []},
    ):
        with pytest.raises(ProtocolError):
            parse_client_message(json.dumps(packet))


def test_replay_boundaries_reconnect_and_delayed_timer_use_the_original_elapsed_ms() -> None:
    deck = tuple(exercise(key, random.Random(7)) for key in ('m-fsu-1', 'm-fsu-2'))
    rules = Practice('ghost', 5, replay=(ReplayStep(240, 0), ReplayStep(1800, 1)))
    plan = PracticePlan(rules, deck, 'formulas', Profile.for_player('ghost', 'Привид', 1200))
    store = Store()
    match = service.create_room(
        store,
        Profile.for_player('player', 'Учень', 1100),
        'duel',
        1000,
        mode='classic',
        topic='formulas',
        plan=plan,
    )
    assert set(store.presence) == {'player'} and match.status is Status.PLAYING
    initial = match.phase_seq
    assert service.next_phase_deadline(match) == 1240
    service.disconnect(store, 'player')
    service.on_phase_timer(store, match.room_code, initial, 1239)
    assert not match.round.answers
    service.on_phase_timer(store, match.room_code, initial, 1270)
    assert match.round.answers['ghost'].elapsed_ms == 240
    assert service.next_phase_deadline(match) == 6000
    service.reconnect(store, 'player', 1300)
    view = battle_view(match, 'player', 1300)
    assert view.round.seat_answers[1].answered and view.round.seat_answers[1].correct is None
    assert not view.round.correct_choice_id and not view.reviews
    assert service.on_phase_timer(store, match.room_code, initial, 1400) is None
    service.answer(store, 'player', match.round.id, match.round.correct_choice_id, 1500)
    assert [seat.score for seat in match.seats] == [100, 100]
    service.on_phase_timer(store, match.room_code, match.phase_seq, 4500)
    assert service.next_phase_deadline(match) == 6300
    service.on_phase_timer(store, match.room_code, match.phase_seq, 9620)
    assert match.round.revealed and match.round.answers['ghost'].elapsed_ms == 1800
    assert match.round.answers['player'].choice_id is None
    assert [seat.score for seat in match.seats] == [100, 100]


def test_late_release_cannot_evict_a_reused_room_code() -> None:
    store = Store()
    original = service.create_room(store, Profile.for_player('old', 'Старий', 1000), 'duel', 1000)
    service.leave(store, 'old', 1000)
    assert service.release(store, original)
    newer = service.create_room(store, Profile.for_player('new', 'Новий', 1000), 'duel', 1001)
    original.room_code = newer.room_code
    assert service.release(store, original) is None
    assert store.match_for('new') is newer
