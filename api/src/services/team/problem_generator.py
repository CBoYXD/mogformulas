"""Deterministic selection, options and difficulty. Keep template order stable for resumable seeds."""

import random

from src.services.team.generators import algebra, calculus, geometry, mechanics, thermal_electricity
from src.services.team.generators.types import Question, Template
from src.services.team.study_questions import PLAYLISTS, study_selection

TEMPLATES: tuple[Template, ...] = (
    *calculus.TEMPLATES,
    *algebra.TEMPLATES,
    *geometry.TEMPLATES,
    *mechanics.TEMPLATES,
    *thermal_electricity.TEMPLATES,
)


def _unique_options(
    rng: random.Random,
    correct_label: str,
    candidates: list[str],
) -> tuple[tuple[str, str, str, str], int]:
    wrongs: list[str] = []
    seen = {correct_label.strip()}
    for cand in candidates:
        c = cand.strip()
        if not c or c in seen:
            continue
        seen.add(c)
        wrongs.append(c)
        if len(wrongs) == 3:
            break

    try:
        base = int(correct_label)
    except ValueError:
        base = 10

    # Shuffle even for a complete set: the next problem depends on this RNG state in existing games.
    offsets = [1, -1, 2, -2, 3, -3, 4, 5, 6, 8, 10]
    rng.shuffle(offsets)
    for offset in offsets:
        if len(wrongs) == 3:
            break
        candidate = str(base + offset)
        if candidate not in seen:
            seen.add(candidate)
            wrongs.append(candidate)

    items = [correct_label, *wrongs[:3]]
    rng.shuffle(items)
    return (items[0], items[1], items[2], items[3]), items.index(correct_label)


def _filter_templates(topic: str) -> list[Template]:
    if topic == 'all':
        return list(TEMPLATES)
    if topic in ('math', 'physics'):
        return [t for t in TEMPLATES if t.subject == topic]
    filtered = [t for t in TEMPLATES if t.topic == topic]
    return filtered if filtered else list(TEMPLATES)


_EASY_KEYS = frozenset(
    {
        'integral-sum',
        'discriminant',
        'vieta',
        'diff-squares',
        'pythagoras',
        'tri-area',
        'circle',
        'uniform',
        'newton2',
        'ohm',
        'resistors',
    }
)


def generate_duel_questions(
    seed: int,
    count: int,
    topic: str = 'all',
    difficulty: str = 'medium',
) -> tuple[Question, ...]:
    """Deterministically generates `count` procedural duel problems for `(seed, topic, difficulty)`."""
    rng = random.Random(seed)
    if topic in PLAYLISTS:
        study = []
        for idx, card in enumerate(study_selection(rng, topic, difficulty, count)):
            right, *others = card.options
            options, correct_idx = _unique_options(rng, f'${right}$', [f'${option}$' for option in others])
            study.append(
                Question(
                    id=f'study-{topic}-{idx}',
                    stem=card.stem,
                    options=options,
                    correct=correct_idx,
                    subject='physics' if card.formula_id.startswith('p-') else 'math',
                    topic=topic,
                    difficulty=card.level,
                    formula_id=card.formula_id,
                )
            )
        return tuple(study)
    pool = _filter_templates(topic)
    rng.shuffle(pool)

    if difficulty == 'easy':
        pool.sort(key=lambda t: 0 if t.key in _EASY_KEYS else 1)

    picked: list[Question] = []
    for idx in range(count):
        tpl = pool[idx % len(pool)]
        stem, answer, wrong_candidates, base_diff, formula_id = tpl.builder(rng, difficulty)
        options, correct_idx = _unique_options(rng, answer, wrong_candidates)
        picked.append(
            Question(
                id=f'gen-{tpl.topic}-{tpl.key}-{idx}',
                stem=stem,
                options=options,
                correct=correct_idx,
                subject=tpl.subject,
                topic=tpl.topic,
                difficulty=base_diff,
                formula_id=formula_id,
            )
        )
    return tuple(picked)
