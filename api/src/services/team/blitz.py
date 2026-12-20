"""Timed 60-second blitz duel: players race independently through the same deterministic question sequence."""

import random
import secrets

from src.core import team as c
from src.services.team.domain import Answer, Blitz, BlitzFeedback, BlitzSeat, Match, Round, Seat


def enabled(format: str) -> bool:
    return format == c.FORMAT_BLITZ


def _new_token(num_bytes: int) -> str:
    return secrets.token_urlsafe(num_bytes)


def _open_question(match: Match, index: int, deadline_ms: int) -> Round:
    deck_index = index % len(match.questions)
    question = match.questions[deck_index]
    order = list(range(len(question.options)))
    random.Random(f'{match.seed}:blitz:{index}').shuffle(order)
    choices = tuple((_new_token(c.CHOICE_ID_BYTES), question.options[option]) for option in order)
    correct_position = order.index(question.correct)
    return Round(
        id=_new_token(c.ROUND_ID_BYTES),
        index=index,
        question=question,
        choices=choices,
        correct_choice_id=choices[correct_position][0],
        deadline_ms=deadline_ms,
    )


def start(match: Match, now: int) -> None:
    deadline_ms = now + c.BLITZ_MS
    match.blitz = Blitz(
        deadline_ms=deadline_ms,
        players={
            seat.user_id: BlitzSeat(
                round=_open_question(match, 0, deadline_ms),
                started_ms=now,
            )
            for seat in match.seats
        },
    )
    match.round = None
    match.phase_seq += 1


def answer(game: Blitz, match: Match, seat: Seat, current: Round, choice_id: str, now: int) -> None:
    correct = choice_id == current.correct_choice_id
    player = game.players[seat.user_id]
    elapsed = max(0, now - player.started_ms)
    points = 1 if correct else 0
    current.answers[seat.user_id] = Answer(
        choice_id=choice_id,
        correct=correct,
        points=points,
        elapsed_ms=elapsed,
    )
    player.answered += 1
    if correct:
        player.correct += 1
        seat.streak += 1
        seat.score += 1
    else:
        seat.streak = 0
    choice_map = dict(current.choices)
    player.last = BlitzFeedback(
        correct=correct,
        given=choice_map[choice_id],
        expected=choice_map[current.correct_choice_id],
        at_ms=now,
    )
    player.index += 1
    player.started_ms = now
    player.round = _open_question(match, player.index, game.deadline_ms)


def next_deadline(game: Blitz) -> int:
    return game.deadline_ms


def advance(game: Blitz, now: int) -> bool:
    if now < game.deadline_ms:
        return False
    for player in game.players.values():
        player.round = None
    return True
