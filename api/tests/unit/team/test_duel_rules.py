"""Additional 1v1 rules remain server-owned and use the same private round lifecycle."""

import pytest

from src.core import team as c
from src.services.team import service
from src.services.team.domain import Match, Profile, Status
from src.services.team.store import Store
from src.services.team.views import battle_view

START = 10_000


def begin(rule: str, mode: str = 'classic') -> tuple[Store, Match]:
    store = Store()
    profiles = [Profile(uid, uid, 1000, 'scholar', 'Знавець') for uid in ('a', 'b')]
    service.queue_join(store, profiles[0], rule, START, mode=mode)
    match = service.queue_join(store, profiles[1], rule, START, mode=mode)
    assert match
    for p in profiles:
        service.set_ready(store, p.user_id, True, START)
    return store, match


def play(store: Store, match: Match, *answers: bool) -> None:
    r = match.round
    assert r
    wrong = next(key for key, _ in r.choices if key != r.correct_choice_id)
    for uid, correct in zip(('a', 'b'), answers, strict=False):
        service.answer(store, uid, r.id, r.correct_choice_id if correct else wrong, r.deadline_ms - 10)
    assert r.reveal_until_ms
    service.on_phase_timer(store, match.room_code, match.phase_seq, r.reveal_until_ms)


@pytest.mark.parametrize(
    ('format', 'mode'),
    [('duel', 'classic'), ('sudden', 'sapper'), ('race', 'terminal'), ('battle', 'treasure')],
)
def test_no_hint(format: str, mode: str) -> None:
    store, match = begin(format, mode)
    assert match.round
    with pytest.raises(service.BattleError, match='підказки'):
        service.use_hint(store, 'a', match.round.id, START)
    assert not match.round.hints
    frame = battle_view(match, 'a', START)
    assert frame.round and frame.round.total == c.ROUND_LIMITS[format]
    assert frame.round.correct_choice_id is None


def test_race_first_to_fifteen() -> None:
    store, match = begin('race')
    for _ in range(14):
        play(store, match, True, True)
    play(store, match, True)
    assert match.status is Status.SETTLING
    assert [s.score for s in match.seats] == [15, 14]


def test_sudden_needs_one_correct() -> None:
    store, match = begin('sudden')
    play(store, match, False, False)
    play(store, match, True, True)
    assert match.status is Status.PLAYING
    play(store, match, False, True)
    assert match.status is Status.SETTLING
    assert [s.score for s in match.seats] == [1, 2]


def test_battle_combo_after_three_successes() -> None:
    store, match = begin('battle')
    play(store, match, True, True)
    play(store, match, True, False)
    play(store, match, True, True)
    assert [s.score for s in match.seats] == [4, 2]
    play(store, match, True, True)
    assert match.status is Status.SETTLING
    assert [s.score for s in match.seats] == [5, 3]


@pytest.mark.parametrize('rule', ['battle', 'race', 'sudden'])
def test_unanswered_rounds_always_end(rule: str) -> None:
    store, match = begin(rule)
    for _ in range(c.ROUND_LIMITS[rule]):
        assert match.round
        service.on_phase_timer(store, match.room_code, match.phase_seq, match.round.deadline_ms)
        assert match.round.reveal_until_ms
        service.on_phase_timer(store, match.room_code, match.phase_seq, match.round.reveal_until_ms)
    assert match.status is Status.SETTLING


@pytest.mark.parametrize('topic', ['formulas', 'integrals', 'trigonometry'])
@pytest.mark.parametrize('difficulty', c.DIFFICULTIES)
def test_race_has_a_full_set_of_distinct_study_questions(topic: str, difficulty: str) -> None:
    from src.services.team.questions import pick_questions

    n = c.ROUND_LIMITS['race']
    items = pick_questions(17, n, topic, difficulty)
    assert items == pick_questions(17, n, topic, difficulty)
    assert len({item.stem for item in items}) == n
    assert len({item.id for item in items}) == n
    for item in items:
        assert item.topic == topic and item.formula_id
        assert all(option.startswith('$') and option.endswith('$') for option in item.options)
        assert len(set(item.options)) == 4 and 0 <= item.correct < 4


def test_reviews_are_only_for_the_viewer_once_the_match_has_finished() -> None:
    store, match = begin('sudden')
    play(store, match, False, False)
    assert not battle_view(match, 'b', START).reviews
    play(store, match, True, False)
    assert not battle_view(match, 'a', START).reviews
    service.mark_settled(match, [], 'alpha')
    a = battle_view(match, 'a', START).reviews
    b = battle_view(match, 'b', START).reviews
    assert len(a) == len(b) == 2
    assert a[1].given == a[1].expected == b[1].expected != b[1].given
    assert not battle_view(match, None, START).reviews
    assert not battle_view(match, 'visitor', START).reviews


def test_formula_bank_uses_distinct_well_formed_statements() -> None:
    from src.services.team.study_questions import FORMULAS, PLAYLISTS

    assert len({card.stem for card in FORMULAS}) == len(FORMULAS)
    for card in FORMULAS:
        assert card.level in {1, 2, 3} and card.stem.count('$') % 2 == 0
        assert len(set(card.options)) == 4 and all('$' not in opt and opt.strip() for opt in card.options)
    assert all(len(deck) >= c.ROUND_LIMITS['race'] for deck in PLAYLISTS.values())


@pytest.mark.parametrize('difficulty', c.DIFFICULTIES)
def test_calculations_match_the_displayed_trig_and_integral_questions(difficulty: str) -> None:
    import math
    import random
    import re

    from src.services.team.problem_generator import TEMPLATES

    rng = random.Random(4)
    templates = {item.key: item.builder for item in TEMPLATES}
    for _ in range(40):
        double = templates['double-cos'](rng, difficulty)
        x = math.acos(int(double.stem.split(' = ')[1].split(',')[0]) / 10)
        assert int(double.answer) == round(100 * math.cos(2 * x))
        half = templates['half-angle'](rng, difficulty)
        x = math.acos(int(half.stem.split(' = ')[1].split(',')[0]) / 5)
        trig = math.sin if 'sin²' in half.stem else math.cos
        assert int(half.answer) == round(10 * trig(x / 2) ** 2)
        assert half.formula_id == ('m-trig-a27' if trig == math.sin else 'm-trig-a28')

        linear = templates['integral-sum'](rng, difficulty)
        _, end, a, b = map(int, re.findall(r'\d+', linear.stem))
        assert int(linear.answer) == end * (a * end + 2 * b) / 2
        composite = templates['substitution'](rng, difficulty)
        _, end, _, _, b = map(int, re.findall(r'\d+', composite.stem))
        assert int(composite.answer) == ((end**2 + b) ** 2 - b**2) / 2


def test_classic_does_not_break_ties_by_speed() -> None:
    store, match = begin('duel', 'classic')
    while match.status is Status.PLAYING:
        r = match.round
        assert r
        service.answer(store, 'a', r.id, r.correct_choice_id, r.deadline_ms - 12_000)
        service.answer(store, 'b', r.id, r.correct_choice_id, r.deadline_ms - 1)
        assert r.reveal_until_ms
        service.on_phase_timer(store, match.room_code, match.phase_seq, r.reveal_until_ms)
    assert [s.score for s in match.seats] == [c.BASE_POINTS * c.ROUNDS] * 2
    assert service.winner_of(match) is None
