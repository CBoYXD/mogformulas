"""Timed treasure duel. Players share a deck and a deadline, never a question or collection state."""

import random
import secrets

from src.core import team as c
from src.services.team.domain import (
    Answer,
    LootDrop,
    LootWave,
    Match,
    Retry,
    Round,
    Seat,
    Treasure,
    TreasureSeat,
)
from src.services.team.questions import Question, pick_questions
from src.services.team.study_questions import PLAYLISTS

CORRECT_REVEAL_MS = 450
WRONG_REVEAL_MS = 1_100
RETRY_GAP = 3
DECK_LIMIT = 120


def enabled(format: str, mode: str) -> bool:
    return format == c.FORMAT_DUEL and mode == 'treasure'


def deck(topic: str, difficulty: str) -> tuple[Question, ...]:
    """Use fresh private randomness. The published room seed is only a resume identifier here."""
    study = topic in PLAYLISTS
    count = len(PLAYLISTS[topic]) if study else DECK_LIMIT
    seed = secrets.randbits(128)
    unique: dict[str, Question] = {}
    for question in pick_questions(seed, count, topic, difficulty):
        # A generated problem can have the same numerical parameters as an earlier one.
        unique.setdefault(' '.join(question.stem.split()), question)
    questions = list(unique.values())
    if study:
        # A full-bank shuffle would erase the difficulty bias used for shorter playlists.
        target = {'easy': 1, 'medium': 2, 'hard': 3}[difficulty]
        rng = random.Random(f'{seed}:order')
        questions.sort(key=lambda q: abs(q.difficulty - target) + 1.75 * rng.random())
        # Several distinct exercises can refer to one method, such as integration
        # by parts. Prefer another method when one is available in the deck.
        for index in range(1, len(questions)):
            recent = {q.formula_id for q in questions[max(0, index - RETRY_GAP) : index]}
            if questions[index].formula_id in recent:
                for other in range(index + 1, len(questions)):
                    if questions[other].formula_id not in recent:
                        questions.insert(index, questions.pop(other))
                        break
    return tuple(questions)


def _choices(question: Question, previous: int | None) -> tuple[tuple[tuple[str, str], ...], str]:
    rng = secrets.SystemRandom()
    order = list(range(len(question.options)))
    rng.shuffle(order)
    position = order.index(question.correct)
    if previous == position:
        target = rng.choice([i for i in range(len(order)) if i != position])
        order[position], order[target] = order[target], order[position]
        position = target
    choices = tuple((secrets.token_urlsafe(c.CHOICE_ID_BYTES), question.options[idx]) for idx in order)
    return choices, choices[position][0]


def _deal(questions: tuple[Question, ...], player: TreasureSeat, now: int, deadline: int) -> None:
    previous = None
    if not player.retry and player.retries and player.retries[0].after_answers <= player.answered:
        retry = player.retries.popleft()
        question, previous = retry.question, retry.previous_position
    elif player.next_fresh < len(questions):
        question = questions[player.next_fresh]
        player.next_fresh += 1
    else:
        player.done = True
        player.retry = False
        player.round = None
        return
    choices, key = _choices(question, previous)
    player.retry = previous is not None
    player.started_ms = now
    player.round = Round(
        id=secrets.token_urlsafe(c.ROUND_ID_BYTES),
        index=player.answered,
        question=question,
        choices=choices,
        correct_choice_id=key,
        deadline_ms=deadline,
    )


def start(match: Match, now: int) -> None:
    game = Treasure(now + c.TREASURE_MS, secrets.randbits(128), {})
    for seat in match.seats:
        player = TreasureSeat()
        _deal(match.questions, player, now, game.deadline_ms)
        game.players[seat.user_id] = player
    match.treasure = game
    match.phase_seq += 1


def answer(game: Treasure, user_id: str, current: Round, choice_id: str, now: int) -> None:
    """A validated answer changes only this player's progress and records a zero-point review."""
    player = game.players[user_id]
    correct = choice_id == current.correct_choice_id
    current.answers[user_id] = Answer(choice_id, correct, 0, max(0, now - player.started_ms))
    player.answered += 1
    if correct:
        player.correct += 1
    elif not player.retry:
        position = next(i for i, (key, _) in enumerate(current.choices) if key == current.correct_choice_id)
        player.retries.append(Retry(current.question, player.answered + RETRY_GAP, position))
    reveal = CORRECT_REVEAL_MS if correct else WRONG_REVEAL_MS
    current.reveal_until_ms = min(game.deadline_ms, now + reveal)


def _wave(game: Treasure, number: int, started_ms: int) -> LootWave:
    """Equal layouts for the same wave number in a match. All claim tokens remain private to a seat."""
    rng = random.Random(f'{game.layout_seed}:{number}')
    fixed: dict[int, c.LootKind] = {
        0: 'coin',
        rng.randint(2, 4): 'bolt',
        rng.randint(10, 12): 'bolt',
        rng.choice((6, 7, 8, 9, 13, 14, 15)): 'crown',
    }
    counts: dict[c.LootKind, int] = {'coin': 7, 'gem': 3, 'bomb': 2, 'rock': 2}
    remaining = [kind for kind, count in counts.items() for _ in range(count)]
    rng.shuffle(remaining)
    free_at = [0] * 4
    drops: list[LootDrop] = []
    for i in range(len(remaining) + len(fixed)):
        kind = fixed[i] if i in fixed else remaining.pop()
        start_ms = max(0, i * 500 - 250)
        duration_ms = rng.randint(1_300, 1_650)
        # Any four intervening starts are at least 1750 ms apart, so a lane is always free.
        lane = rng.choice([index for index, available in enumerate(free_at) if available <= start_ms])
        free_at[lane] = start_ms + duration_ms + 100
        drops.append(LootDrop(secrets.token_urlsafe(c.CHOICE_ID_BYTES), kind, start_ms, duration_ms, lane))
    return LootWave(secrets.token_urlsafe(c.ROUND_ID_BYTES), started_ms, tuple(drops))


def collect(wave: LootWave, seat: Seat, drop_id: str, now: int) -> bool:
    """The caller verifies match and wave identity. A drop is collectible once during its flight."""
    elapsed = now - wave.started_ms
    if drop_id in wave.taken or not 0 <= elapsed < c.TREASURE_WAVE_MS:
        return False
    drop = next((item for item in wave.drops if item.id == drop_id), None)
    if drop is None or not drop.start_ms <= elapsed < drop.start_ms + drop.duration_ms:
        return False
    wave.taken.add(drop_id)
    if drop.kind == 'bolt':
        wave.boost_until_ms = now + c.TREASURE_BOOST_MS
    else:
        points = c.TREASURE_POINTS[drop.kind]
        if points > 0 and now < wave.boost_until_ms:
            points *= 2
        seat.score = max(0, seat.score + points)
    return True


def next_deadline(game: Treasure) -> int:
    """One room timer covers both players' independent reveals and waves."""
    deadline = game.deadline_ms
    for player in game.players.values():
        if player.round and player.round.reveal_until_ms is not None:
            deadline = min(deadline, player.round.reveal_until_ms)
        if player.wave:
            deadline = min(deadline, player.wave.started_ms + c.TREASURE_WAVE_MS)
    return deadline


def advance(game: Treasure, questions: tuple[Question, ...], now: int) -> bool:
    """Advance all due transitions and signal settlement. Late callbacks never extend a wave."""
    for player in game.players.values():
        if now >= game.deadline_ms:
            player.done = True
            player.round = None
            player.wave = None
            continue
        reveal = player.round.reveal_until_ms if player.round else None
        if reveal is not None and now >= reveal:
            player.round = None
            if player.progress == c.TREASURE_REQUIRED:
                player.waves += 1
                player.wave = _wave(game, player.waves, reveal)
            else:
                _deal(questions, player, reveal, game.deadline_ms)
        if player.wave:
            end = player.wave.started_ms + c.TREASURE_WAVE_MS
            if now >= end:
                player.wave = None
                _deal(questions, player, end, game.deadline_ms)
    return all(player.done for player in game.players.values())
