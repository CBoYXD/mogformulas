"""Reviewed fixed prompts and the public question-selection entry point."""

import csv
from pathlib import Path

from src.services.team.generators.types import Question as Question
from src.services.team.problem_generator import generate_duel_questions


def _bank() -> tuple[Question, ...]:
    with Path(__file__).with_suffix('.csv').open(encoding='utf-8', newline='') as file:
        rows = csv.reader(file, delimiter=';')
        next(rows)
        return tuple(
            Question(key, stem, (a, b, c, d), int(correct), subject, topic, int(level))
            for key, subject, topic, level, stem, correct, a, b, c, d in rows
        )


BANK = _bank()
QUESTIONS_BY_ID: dict[str, Question] = {question.id: question for question in BANK}


def pick_questions(
    seed: int,
    count: int,
    topic: str = 'all',
    difficulty: str = 'medium',
) -> tuple[Question, ...]:
    """Deterministic procedural duel questions with randomized numbers per `(seed, topic, difficulty)`."""
    return generate_duel_questions(seed=seed, count=count, topic=topic, difficulty=difficulty)
