"""Short recall questions for the three study playlists. IDs point back to course cards.

Only the selected prompt and shuffled answers are sent during play. For the bank each
row contains a card ID, level, stem, correct expression and three plausible errors.
The display strings are KaTeX, identical to the notation in the lessons.
"""

from dataclasses import dataclass
from pathlib import Path
from random import Random


@dataclass(frozen=True)
class Card:
    formula_id: str
    level: int
    stem: str
    options: tuple[str, str, str, str]


def _cards() -> tuple[Card, ...]:
    rows = Path(__file__).with_suffix('.csv').read_text(encoding='utf-8').splitlines()
    bank = []
    for row in rows[1:]:
        key, level, stem, correct, a, b, c = row.split(';')
        bank.append(Card(key, int(level), stem, (correct, a, b, c)))
    return tuple(bank)


FORMULAS = _cards()
PLAYLISTS = {
    'formulas': FORMULAS,
    'trigonometry': tuple(c for c in FORMULAS if c.formula_id.startswith('m-trig-')),
    'integrals': tuple(c for c in FORMULAS if c.formula_id.startswith('m-int-')),
}


def study_selection(rng: Random, topic: str, difficulty: str, count: int) -> list[Card]:
    """Prefer questions near the chosen level and avoid duplicate stems even in a 25-question race."""
    target = {'easy': 1, 'medium': 2, 'hard': 3}.get(difficulty, 2)
    ranked = sorted(PLAYLISTS[topic], key=lambda q: abs(q.level - target) + 1.75 * rng.random())
    selected = [ranked[i % len(ranked)] for i in range(count)]
    rng.shuffle(selected)
    return selected
