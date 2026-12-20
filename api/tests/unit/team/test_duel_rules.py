"""Additional 1v1 rules remain server-owned and use the same private round lifecycle."""

import pytest

from src.core import team as c
from src.services.team import service
from src.services.team.domain import Match, Profile, Status
from src.services.team.store import Store
from src.services.team.views import battle_view

START = 10_000


def begin(rule: str) -> tuple[Store, Match]:
    store = Store()
    profiles = [Profile(uid, uid, 1000, 'scholar', 'Знавець') for uid in ('a', 'b')]
    service.queue_join(store, profiles[0], rule, START, mode='classic')
    match = service.queue_join(store, profiles[1], rule, START, mode='classic')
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


@pytest.mark.parametrize('format', ['duel', 'battle'])
def test_no_hint(format: str) -> None:
    store, match = begin(format)
    assert match.round
    with pytest.raises(service.BattleError, match='підказки'):
        service.use_hint(store, 'a', match.round.id, START)
    assert not match.round.hints
    frame = battle_view(match, 'a', START)
    assert frame.round and frame.round.total == c.ROUND_LIMITS[format]
    assert frame.round.correct_choice_id is None


def test_battle_combo_after_three_successes() -> None:
    store, match = begin('battle')
    play(store, match, True, True)
    play(store, match, True, False)
    play(store, match, True, True)
    assert [s.score for s in match.seats] == [4, 2]
    play(store, match, True, True)
    assert match.status is Status.SETTLING
    assert [s.score for s in match.seats] == [5, 3]


def test_unanswered_battle_rounds_always_end() -> None:
    store, match = begin('battle')
    for _ in range(c.ROUND_LIMITS['battle']):
        assert match.round
        service.on_phase_timer(store, match.room_code, match.phase_seq, match.round.deadline_ms)
        assert match.round.reveal_until_ms
        service.on_phase_timer(store, match.room_code, match.phase_seq, match.round.reveal_until_ms)
    assert match.status is Status.SETTLING


def test_only_classic_mode_is_accepted() -> None:
    store = Store()
    p = Profile('a', 'a', 1000, 'scholar', 'Знавець')
    for bad in ('sapper', 'terminal', 'treasure'):
        with pytest.raises(service.BattleError, match='режим'):
            service.queue_join(store, p, 'duel', START, mode=bad)
