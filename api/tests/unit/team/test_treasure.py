"""Independent timed treasure duels exercised with a server-controlled clock."""

import json
from collections import Counter

import pytest

from src.api.team_protocol import ProtocolError, parse_client_message
from src.core import team as c
from src.schemas.team_commands import CollectLoot
from src.services.team import service, treasure
from src.services.team.domain import LootDrop, LootWave, Match, Profile, Round, Seat, Status, Treasure
from src.services.team.store import Store
from src.services.team.views import battle_view

START = 1_000_000
END = START + 120_000


def begin(
    *, queue: bool = False, count: int | None = None, format: str = 'duel'
) -> tuple[Store, Match, Treasure]:
    store = Store()
    a, b = (Profile(uid, uid, 1000, 'scholar', 'Знавець') for uid in ('alice', 'bob'))
    if queue:
        assert service.queue_join(store, a, format, START, mode='treasure') is None
        match = service.queue_join(store, b, format, START, mode='treasure')
        assert match
    else:
        match = service.create_room(store, a, format, START, mode='treasure', topic='integrals')
        service.join_room(store, b, match.room_code, START)
    if count is not None:
        match.questions = match.questions[:count]
    assert battle_view(match, 'alice', START).treasure is None
    for uid in ('alice', 'bob'):
        service.set_ready(store, uid, True, START)
    assert match.treasure is not None
    return store, match, match.treasure


def respond(store: Store, game: Treasure, now: int, right: bool = True, uid: str = 'alice') -> Round:
    question = game.players[uid].round
    assert question
    selected = next(key for key, _ in question.choices if (key == question.correct_choice_id) == right)
    service.answer(store, uid, question.id, selected, now)
    return question


def tick(store: Store, match: Match, now: int) -> None:
    assert service.on_phase_timer(store, match.room_code, match.phase_seq, now) is match


def play(store: Store, match: Match, game: Treasure, now: int, right: bool = True, uid: str = 'alice') -> int:
    question = respond(store, game, now, right, uid)
    assert question.reveal_until_ms
    tick(store, match, question.reveal_until_ms)
    return question.reveal_until_ms


def start_wave(store: Store, match: Match, game: Treasure, now: int, uid: str = 'alice') -> LootWave:
    for _ in range(3):
        now = play(store, match, game, now, uid=uid)
    wave = game.players[uid].wave
    assert wave
    return wave


def position(question: Round) -> int:
    return [key for key, _ in question.choices].index(question.correct_choice_id)


def test_wire_format_only_accepts_the_pair_of_opaque_ids() -> None:
    request = {'type': 'collect_loot', 'waveId': 'wave', 'dropId': 'id'}
    assert parse_client_message(json.dumps(request)) == CollectLoot('wave', 'id')
    for invalid in (
        {'waveId': ''},
        {'dropId': 0},
        {'dropId': 'a' * 65},
        {'points': 1000},
        {'elapsedMs': 200},
    ):
        with pytest.raises(ProtocolError):
            parse_client_message(json.dumps({**request, **invalid}))


@pytest.mark.parametrize('topic', c.DUEL_TOPICS)
def test_private_deck_has_no_duplicate_prompts(topic: str) -> None:
    deck = treasure.deck(topic, 'medium')
    assert len(deck) >= 25
    assert len(deck) == len({q.stem for q in deck}) == len({q.id for q in deck})


def test_public_seed_does_not_determine_the_deck(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(service, 'new_seed', lambda: 321)
    private = iter((1000, 1001, 1002, 1003))
    monkeypatch.setattr(treasure.secrets, 'randbits', lambda _: next(private))
    _, a, _ = begin()
    _, b, _ = begin()
    assert a.seed == b.seed == 321
    assert [q.stem for q in a.questions] != [q.stem for q in b.questions]


@pytest.mark.parametrize('format', ['race', 'battle', 'sudden'])
def test_other_treasure_formats_keep_their_ordinary_rules(format: str) -> None:
    store = Store()
    for uid in ('alice', 'bob'):
        match = service.queue_join(
            store, Profile(uid, uid, 1000, 'scholar', 'Знавець'), format, START, mode='treasure'
        )
    assert match
    for uid in ('alice', 'bob'):
        service.set_ready(store, uid, True, START)
    assert match.treasure is None and match.round
    assert match.round.deadline_ms == START + c.ROUND_MS
    with pytest.raises(service.BattleError):
        service.collect_loot(store, 'alice', 'wave', 'loot', START)


def test_questions_are_independent_with_private_reveals_and_one_room_timer() -> None:
    store, match, game = begin(queue=True)
    assert match.round is None
    assert service.next_phase_deadline(match) == END
    a, b = game.players.values()
    assert a.round and b.round and a.round.question is b.round.question
    assert a.round.id != b.round.id
    assert {item[0] for item in a.round.choices}.isdisjoint(item[0] for item in b.round.choices)
    for viewer in (None, 'visitor'):
        hidden = battle_view(match, viewer, START)
        assert hidden.treasure is None and hidden.round is None
    public = battle_view(match, 'alice', START).model_dump(by_alias=True)
    assert public['treasure'] == {
        'answered': 0,
        'correct': 0,
        'progress': 0,
        'waves': 0,
        'retry': False,
        'done': False,
        'wave': None,
        'deadlineInMs': 120000,
    }
    assert public['round']['correctChoiceId'] is None
    assert public['round']['deadlineInMs'] == 120000
    with pytest.raises(service.BattleError, match='підказки'):
        service.use_hint(store, 'alice', a.round.id, START)
    with pytest.raises(service.BattleError):
        service.answer(store, 'bob', a.round.id, a.round.correct_choice_id, START)
    with pytest.raises(service.BattleError):
        service.answer(store, 'bob', b.round.id, a.round.correct_choice_id, START)
    first = respond(store, game, START + 100)
    seq = match.phase_seq
    assert first.reveal_until_ms == START + 550
    assert first.answers['alice'].points == 0
    assert not b.round.revealed and b.answered == 0
    private = battle_view(match, 'bob', START + 100).model_dump_json(by_alias=True)
    assert first.id not in private and first.correct_choice_id not in private
    assert not battle_view(match, 'alice', START + 100).reviews
    with pytest.raises(service.BattleError):
        service.answer(store, 'alice', first.id, first.correct_choice_id, START + 200)
    other = respond(store, game, START + 250, False, 'bob')
    assert other.reveal_until_ms == START + 1350
    assert service.on_phase_timer(store, match.room_code, seq, START + 550) is None
    assert service.next_phase_deadline(match) == START + 550
    tick(store, match, START + 550)
    assert a.round is not first and b.round is other
    assert service.next_phase_deadline(match) == START + 1350
    tick(store, match, START + 1350)
    assert a.round.question is b.round.question is match.questions[1]
    assert service.next_phase_deadline(match) == END


def test_mistakes_repeat_once_after_three_others_and_no_consecutive_retries() -> None:
    store, match, game = begin(count=7)
    a = game.players['alice']
    first = a.round
    now = play(store, match, game, START, False)
    second = a.round
    assert first and second
    now = play(store, match, game, now, False)
    for _ in range(2):
        now = play(store, match, game, now)
    assert a.retry and a.round and a.round.question is first.question
    assert a.round.id != first.id and position(a.round) != position(first)
    assert {key for key, _ in first.choices}.isdisjoint(key for key, _ in a.round.choices)
    now = play(store, match, game, now, False)
    assert not a.retry and a.round.question is match.questions[4]
    assert a.progress == 2 and a.answered == 5
    reveal = respond(store, game, now)
    assert a.progress == 3 and a.waves == 0 and reveal.reveal_until_ms
    now = reveal.reveal_until_ms
    tick(store, match, now)
    assert a.wave and a.wave.started_ms == now and a.progress == 0 and a.waves == 1
    assert a.round is None and match.seats[0].score == 0
    tick(store, match, now + 10_000)
    assert a.round and a.retry and a.round.question is second.question
    assert position(a.round) != position(second)
    now = play(store, match, game, now + 10_000)
    assert a.progress == 1 and not a.retries
    while not a.done:
        now = play(store, match, game, now, False)
    counts = Counter(review.stem for review in match.reviews['alice'])
    assert counts[first.question.stem] == counts[second.question.stem] == 2
    assert all(counts[q.stem] == 1 for q in match.questions[2:5])
    assert max(counts.values()) == 2
    assert a.answered == len(match.reviews['alice'])
    assert match.status is Status.PLAYING


def test_deck_exhaustion_waits_for_both_players_and_finishes_early() -> None:
    store, match, game = begin(count=1)
    play(store, match, game, START)
    view = battle_view(match, 'alice', START + 450)
    assert view.treasure and view.treasure.done and view.round is None and not view.treasure.wave
    assert match.status is Status.PLAYING
    play(store, match, game, START + 500, False, 'bob')
    assert match.status is Status.SETTLING and service.next_phase_deadline(match) is None
    assert service.winner_of(match) is None
    service.mark_settled(match, [], None)
    a, b = (battle_view(match, uid, END) for uid in ('alice', 'bob'))
    assert a.treasure and a.treasure.correct == 1 and a.treasure.deadline_in_ms == 0
    assert len(a.reviews) == len(b.reviews) == 1
    assert a.reviews[0].expected == a.reviews[0].given != b.reviews[0].given
    assert not battle_view(match, 'visitor', END).reviews


def test_wave_items_fairness_and_private_tokens() -> None:
    _, _, game = begin()
    for n in range(1, 81):
        wave = treasure._wave(game, n, START)
        other = treasure._wave(game, n, START + 150)
        assert wave.id != other.id
        assert len({item.id for item in (*wave.drops, *other.drops)}) == 36
        assert Counter(item.kind for item in wave.drops) == {
            'coin': 8,
            'gem': 3,
            'bomb': 2,
            'rock': 2,
            'bolt': 2,
            'crown': 1,
        }
        assert wave.drops[0].kind == 'coin'
        assert [d.kind for d in wave.drops[2:5]].count('bolt') == 1
        assert [d.kind for d in wave.drops[10:13]].count('bolt') == 1
        assert next(i for i, d in enumerate(wave.drops) if d.kind == 'crown') in (6, 7, 8, 9, 13, 14, 15)
        free = [0] * 4
        for i, (drop, peer) in enumerate(zip(wave.drops, other.drops, strict=True)):
            assert (drop.start_ms, drop.duration_ms, drop.lane, drop.kind) == (
                peer.start_ms,
                peer.duration_ms,
                peer.lane,
                peer.kind,
            )
            assert drop.start_ms == max(0, i * 500 - 250)
            assert 1300 <= drop.duration_ms <= 1650
            assert 0 <= drop.lane < 4 and drop.start_ms >= free[drop.lane]
            free[drop.lane] = drop.start_ms + drop.duration_ms + 100


def test_loot_is_single_use_scoped_to_the_current_player_and_visible_interval() -> None:
    store, match, game = begin()
    wave = start_wave(store, match, game, START)
    now = wave.started_ms
    first, second = wave.drops[:2]
    assert service.next_phase_deadline(match) == now + 10_000
    for actor, wave_id, item in (
        ('bob', wave.id, first.id),
        ('alice', 'fake', first.id),
        ('alice', wave.id, 'fake'),
        ('alice', wave.id, second.id),
    ):
        with pytest.raises(service.BattleError):
            service.collect_loot(store, actor, wave_id, item, now)
    assert match.seats[0].score == 0
    service.collect_loot(store, 'alice', wave.id, first.id, now)
    assert match.seats[0].score == 10
    with pytest.raises(service.BattleError):
        service.collect_loot(store, 'alice', wave.id, first.id, now + 100)
    with pytest.raises(service.BattleError):
        service.collect_loot(store, 'alice', wave.id, second.id, now + second.start_ms + second.duration_ms)
    assert match.seats[0].score == 10
    snapshot = battle_view(match, 'alice', now + 200).model_dump(by_alias=True)
    assert snapshot['round'] is None and snapshot['treasure']['wave']['elapsedMs'] == 200
    assert snapshot['treasure']['wave']['taken'] == [first.id]
    assert [s['score'] for s in snapshot['teams']] == [10, 0]
    private = battle_view(match, 'bob', now + 200).model_dump_json(by_alias=True)
    assert wave.id not in private and first.id not in private
    assert service.winner_of(match) == 'alpha'


def test_boost_refreshes_only_positive_items_and_score_has_a_floor() -> None:
    seat = Seat('user', 'User', 'alpha', 'scholar', 'Знавець', 1000)
    kinds: list[c.LootKind] = ['bomb', 'bolt', 'coin', 'gem', 'rock', 'bolt', 'crown', 'coin', 'bomb']
    times = [0, 100, 200, 300, 400, 1200, 3500, 4200, 4400]
    drops = tuple(LootDrop(str(i), kind, times[i], 1300, i % 4) for i, kind in enumerate(kinds))
    wave = LootWave('wave', START, drops)
    for i, total in enumerate([0, 0, 20, 120, 90, 90, 390, 400, 300]):
        assert treasure.collect(wave, seat, str(i), START + times[i])
        assert seat.score == total
    assert wave.boost_until_ms == START + 4200


def test_deadline_clips_collection_and_reveal_without_overtime() -> None:
    store, match, game = begin()
    wave = start_wave(store, match, game, END - 1600)
    assert END - wave.started_ms == 250
    service.collect_loot(store, 'alice', wave.id, wave.drops[0].id, END - 1)
    other = respond(store, game, END - 1, True, 'bob')
    assert other.reveal_until_ms == END
    with pytest.raises(service.BattleError):
        service.collect_loot(store, 'alice', wave.id, wave.drops[1].id, END)
    with pytest.raises(service.BattleError) as refusal:
        service.leave(store, 'bob', END)
    assert refusal.value.code == 'settling'
    assert service.next_phase_deadline(match) == END
    tick(store, match, END)
    assert match.status is Status.SETTLING and service.winner_of(match) == 'alpha'
    assert all(player.done and not player.round and not player.wave for player in game.players.values())


def test_delayed_timer_crosses_wave_without_extending_it_and_answer_timeout_is_strict() -> None:
    store, match, game = begin()
    now = START
    for _ in range(2):
        now = play(store, match, game, now)
    third = respond(store, game, now)
    assert third.reveal_until_ms
    tick(store, match, third.reveal_until_ms + 12_000)
    player = game.players['alice']
    assert player.round and player.round.question is match.questions[3] and player.waves == 1
    with pytest.raises(service.BattleError):
        respond(store, game, END)
    assert player.answered == 3
    tick(store, match, END + 1)
    assert match.status is Status.SETTLING


@pytest.mark.parametrize('topic', ['integrals', 'trigonometry', 'formulas'])
@pytest.mark.parametrize(('difficulty', 'level'), [('easy', 1), ('medium', 2), ('hard', 3)])
def test_study_deck_frontloads_the_requested_level_without_losing_cards(
    topic: str, difficulty: str, level: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    cards = treasure.PLAYLISTS[topic]
    early = 0
    for seed in range(10):
        monkeypatch.setattr(treasure.secrets, 'randbits', lambda _, seed=seed: seed)
        deck = treasure.deck(topic, difficulty)
        assert len(deck) == len(cards)
        assert {q.stem for q in deck} == {q.stem for q in cards}
        for index, question in enumerate(deck):
            recent = {q.formula_id for q in deck[max(0, index - 3) : index]}
            if question.formula_id in recent:
                assert all(q.formula_id in recent for q in deck[index:])
        early += sum(q.difficulty == level for q in deck[:8])
    assert early > 40  # A majority of opening prompts match the requested level.


def test_a_retry_moves_the_answer_even_when_the_shuffle_repeats_the_same_order(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Hold only the shuffle fixed. Exercise the public transition and keep every real choice identifier.
    monkeypatch.setattr(treasure.secrets.SystemRandom, 'shuffle', lambda self, sequence: None)
    store, match, game = begin(count=5)
    seat = game.players['alice']
    initial = seat.round
    assert initial is not None
    now = START
    # Two misses keep the player out of a collection wave until the first retry is due.
    for correct in (False, False, True, True):
        now = play(store, match, game, now, correct)
    retry = seat.round
    assert seat.retry and retry and retry.question == initial.question
    assert position(retry) != position(initial)
    assert dict(retry.choices)[retry.correct_choice_id] == dict(initial.choices)[initial.correct_choice_id]
    assert set(dict(retry.choices)).isdisjoint(dict(initial.choices))
    respond(store, game, now, True)
    assert seat.correct == 3 and seat.answered == 5
