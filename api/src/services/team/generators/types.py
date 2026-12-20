"""Shared contracts for a numerical problem, its builder and the server question."""

import random
from collections.abc import Callable
from dataclasses import dataclass
from typing import NamedTuple


@dataclass(frozen=True)
class Question:
    id: str
    stem: str
    options: tuple[str, str, str, str]
    correct: int  # index into `options`
    subject: str = 'math'  # 'math' | 'physics'
    topic: str = 'algebra'  # 'algebra' | 'geometry' | 'mechanics' | 'thermo_electro'
    difficulty: int = 2  # 1=easy, 2=medium, 3=hard
    formula_id: str | None = None


class Problem(NamedTuple):
    stem: str
    answer: str
    distractors: list[str]
    level: int
    formula_id: str


TemplateBuilder = Callable[[random.Random, str], Problem]


@dataclass(frozen=True)
class Template:
    key: str
    subject: str
    topic: str
    builder: TemplateBuilder
