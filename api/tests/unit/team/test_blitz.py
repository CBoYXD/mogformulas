"""60-second blitz duel: shared sequence, independent player pace, +1 per correct."""

from src.core import team as c
from src.services.team import service
from src.services.team.domain import Match, Profile, Status
from src.services.team.store import Store
from src.services.team.views import battle_view

START = 10_000


def begin_blitz() -> tuple[Store, Match]:
    store = Store()
    profiles = [Profile(uid, uid, 1000, 'scholar', 'Знавець') for uid in ('a', 'b')]
    service.queue_join(store, profiles[0], c.FORMAT_BLITZ, START, mode='classic')
    match = service.queue_join(store, profiles[1], c.FORMAT_BLITZ, START, mode='classic')
    assert match is not None
    for p in profiles:
        service.set_ready(store, p.user_id, True, START)
    return store, match


def test_blitz_shared_timer_independent_pace_and_scoring() -> None:
    store, match = begin_blitz()
    assert match.status is Status.PLAYING
    assert match.blitz is not None
    assert match.round is None

    va = battle_view(match, 'a', START)
    vb = battle_view(match, 'b', START)
    assert va.blitz is not None and vb.blitz is not None
    assert va.round is not None and vb.round is not None
    assert va.round.stem == vb.round.stem
    assert va.round.correct_choice_id is None

    # Player A answers Q0 correctly and immediately advances to Q1 without moving B.
    ra = match.blitz.players['a'].round
    assert ra is not None
    service.answer(store, 'a', ra.id, ra.correct_choice_id, START + 1000)
    va2 = battle_view(match, 'a', START + 1000)
    vb2 = battle_view(match, 'b', START + 1000)
    assert va2.seats[0].score == 1
    assert va2.seats[0].answered == 1
    assert va2.blitz is not None and va2.blitz.last is not None and va2.blitz.last.correct is True
    assert vb2.round is not None and vb2.round.index == 0

    # Player A answers Q1 wrongly; score stays 1, streak resets.
    ra1 = match.blitz.players['a'].round
    assert ra1 is not None
    wrong = next(cid for cid, _ in ra1.choices if cid != ra1.correct_choice_id)
    service.answer(store, 'a', ra1.id, wrong, START + 2000)
    assert match.seats[0].score == 1
    assert match.seats[0].streak == 0

    # Match settles as soon as the shared 60-second deadline expires.
    service.on_phase_timer(store, match.room_code, match.phase_seq, START + c.BLITZ_MS)
    assert match.status is Status.SETTLING
