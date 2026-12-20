"""Private decks for practice rooms. The public catalog exposes IDs and titles, never answer keys."""

import csv
import random
from dataclasses import dataclass
from pathlib import Path

from src.services.team.questions import Question
from src.services.team.study_questions import FORMULAS


@dataclass(frozen=True)
class Formula:
    id: str
    topic: str
    level: int
    title: str
    latex: str
    wrong: str

    @property
    def category(self) -> str:
        if self.topic.startswith('phy-'):
            return 'physics'
        if self.topic.startswith('geo-'):
            return 'geometry'
        if self.topic.startswith('alg-trig-'):
            return 'trigonometry'
        if self.topic == 'alg-integ':
            return 'integrals'
        return 'algebra'


def _load() -> dict[str, Formula]:
    with Path(__file__).with_suffix('.csv').open(encoding='utf-8', newline='') as file:
        rows = csv.reader(file, delimiter=';')
        next(rows)
        return {
            key: Formula(key, topic, int(level), title, latex, wrong)
            for key, topic, level, title, latex, wrong in rows
        }


CATALOG = _load()


def category(formula_id: str | None, fallback: str) -> str:
    return CATALOG[formula_id].category if formula_id in CATALOG else fallback


def exercise(key: str, rng: random.Random) -> Question:
    """Prefer hand-written exercises. Otherwise test recall using the curriculum's common error."""
    formula = CATALOG[key]
    curated = [card for card in FORMULAS if card.formula_id == key]
    if curated:
        card = rng.choice(curated)
        stem, options = card.stem, card.options
    else:
        stem = f'Оберіть правильний запис. {formula.title}'
        alternatives = sorted(
            {
                other.latex
                for other in CATALOG.values()
                if other.category == formula.category
                and other.title != formula.title
                and other.latex not in (formula.latex, formula.wrong)
            }
        )
        a, b = rng.sample(alternatives, 2)
        options = (formula.latex, formula.wrong, a, b)
    x, y, z, w = (f'${option}$' for option in options)
    return Question(
        id=key,
        stem=stem,
        options=(x, y, z, w),
        correct=0,
        subject='physics' if formula.category == 'physics' else 'math',
        topic=formula.category,
        difficulty=formula.level,
        formula_id=key,
    )
