import random

from src.services.team.generators.types import Problem, Template


def _double_cos(rng: random.Random, difficulty: str) -> Problem:
    c = rng.choice([0, 5, 10]) if difficulty == 'easy' else rng.randint(-9, 9)
    value = 2 * c * c - 100
    stem = f'Якщо 10 cos x = {c}, то чому дорівнює 100 cos 2x?'
    return Problem(stem, str(value), [str(-value), str(100 - c * c), str(2 * c * c)], 2, 'm-trig-a9')


def _half_angle(rng: random.Random, _difficulty: str) -> Problem:
    c = rng.randint(-4, 4)
    sin = rng.choice([True, False])
    value = 5 - c if sin else 5 + c
    name = 'sin' if sin else 'cos'
    stem = f'Якщо 5 cos x = {c}, обчисліть 10 {name}²(x/2).'
    card = 'm-trig-a27' if sin else 'm-trig-a28'
    return Problem(stem, str(value), [str(10 - value), str(value * 2), str(c * c)], 2, card)


def _integral_sum(rng: random.Random, difficulty: str) -> Problem:
    a, b = rng.randint(1, 6), rng.randint(1, 9)
    t = 1 if difficulty == 'easy' else rng.randint(2, 4)
    value = a * t * t + b * t
    stem = rf'Обчисліть інтеграл $\int_0^{{{t}}}({2 * a}x+{b})\,dx$'
    return Problem(stem, str(value), [str(value * 2), str(2 * a * t + b), str(value - b * t)], 2, 'm-int-15')


def _substitution(rng: random.Random, _difficulty: str) -> Problem:
    t, b = rng.choice([2, 4]), rng.randint(1, 5)
    value = (t**4) // 2 + b * t * t
    stem = rf'Обчисліть заміною $\int_0^{{{t}}}2x(x^2+{b})\,dx$'
    return Problem(stem, str(value), [str(value * 2), str(t * t + b), str(value + b * b)], 3, 'm-int-18')


TEMPLATES = (
    Template('double-cos', 'math', 'algebra', _double_cos),
    Template('half-angle', 'math', 'algebra', _half_angle),
    Template('integral-sum', 'math', 'algebra', _integral_sum),
    Template('substitution', 'math', 'algebra', _substitution),
)
