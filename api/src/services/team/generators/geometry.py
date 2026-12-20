import random

from src.services.team.generators.types import Problem, Template

_TRIPLES = ((3, 4, 5), (5, 12, 13), (6, 8, 10), (8, 15, 17), (9, 12, 15), (7, 24, 25))


def _geo_pythagoras(rng: random.Random, difficulty: str) -> Problem:
    a, b, c = rng.choice(_TRIPLES[:3] if difficulty == 'easy' else _TRIPLES)
    if rng.random() > 0.45:
        stem = f'Катети прямокутного трикутника дорівнюють {a} см і {b} см. Знайдіть гіпотенузу (у см)'
        return Problem(stem, str(c), [str(a + b), str(c + 2), str(max(1, c - 2))], 1, 'm-tri-2')
    stem = f'Гіпотенуза прямокутного трикутника {c} см, один із катетів {a} см. Знайдіть другий катет (у см)'
    return Problem(stem, str(b), [str(c - a), str(b + 2), str(max(1, b - 2))], 1, 'm-tri-2')


def _geo_triangle_area(rng: random.Random, _difficulty: str) -> Problem:
    a = rng.randint(4, 15) * 2
    h = rng.randint(3, 12)
    s = a * h // 2
    stem = f'Основа трикутника a = {a} см, висота h = {h} см. Знайдіть площу трикутника (у см²)'
    return Problem(stem, str(s), [str(a * h), str(s + h), str(a + h)], 1, 'm-tri-3')


def _geo_trapezoid(rng: random.Random, _difficulty: str) -> Problem:
    a = rng.randint(4, 12)
    b = a + rng.randint(2, 8) * 2
    h = rng.randint(3, 10)
    s = ((a + b) // 2) * h
    stem = f'Основи трапеції {a} см і {b} см, висота {h} см. Знайдіть площу трапеції (у см²)'
    return Problem(stem, str(s), [str((a + b) * h), str(a * b), str(s + h)], 2, 'm-quad-g6')


def _geo_rhombus(rng: random.Random, _difficulty: str) -> Problem:
    d1 = rng.randint(3, 10) * 2
    d2 = rng.randint(4, 12)
    s = (d1 * d2) // 2
    stem = f'Діагоналі ромба дорівнюють {d1} см і {d2} см. Знайдіть площу ромба (у см²)'
    return Problem(stem, str(s), [str(d1 * d2), str(d1 + d2), str(s + d2)], 2, 'm-quad-g5')


def _geo_circle(rng: random.Random, _difficulty: str) -> Problem:
    r = rng.randint(3, 12)
    ask_area = rng.random() > 0.4
    if ask_area:
        stem = f'Знайдіть площу круга радіуса R = {r} см'
        return Problem(
            stem, f'{r * r}π см²', [f'{2 * r}π см²', f'{r}π см²', f'{r * r + r}π см²'], 1, 'm-circ-2'
        )
    stem = f'Знайдіть довжину кола радіуса R = {r} см'
    return Problem(stem, f'{2 * r}π см', [f'{r * r}π см', f'{r}π см', f'{2 * r + 2}π см'], 1, 'm-circ-1')


def _geo_vector_dot(rng: random.Random, _difficulty: str) -> Problem:
    x1, y1 = rng.randint(-5, 7), rng.randint(-5, 7)
    x2, y2 = rng.randint(-5, 7), rng.randint(-5, 7)
    ans = x1 * x2 + y1 * y2
    stem = f'Знайдіть скалярний добуток векторів a({x1}; {y1}) та b({x2}; {y2})'
    return Problem(
        stem,
        str(ans),
        [str(x1 * y2 - y1 * x2), str(x1 * x2 - y1 * y2), str(x1 + x2 + y1 + y2)],
        2,
        'm-vec-17',
    )


def _geo_pyramid_vol(rng: random.Random, _difficulty: str) -> Problem:
    s_base = rng.randint(4, 14) * 3
    h = rng.randint(4, 12)
    v = s_base * h // 3
    stem = f'Площа основи піраміди {s_base} см², висота {h} см. Знайдіть об’єм піраміди (у см³)'
    return Problem(stem, str(v), [str(s_base * h), str(s_base * h // 2), str(v + s_base)], 3, 'm-stp-5')


def _geo_cylinder_cone(rng: random.Random, difficulty: str) -> Problem:
    r = rng.randint(2, 6)
    h = rng.randint(2, 5) * 3
    is_cone = difficulty == 'hard' or rng.random() > 0.5
    if is_cone:
        v = r * r * h // 3
        stem = f'Радіус основи конуса R = {r} см, висота H = {h} см. Знайдіть об’єм конуса'
        return Problem(
            stem, f'{v}π см³', [f'{r * r * h}π см³', f'{r * h}π см³', f'{v + r * r}π см³'], 3, 'm-str-3'
        )
    v = r * r * h
    stem = f'Радіус основи циліндра R = {r} см, висота H = {h} см. Знайдіть об’єм циліндра'
    return Problem(stem, f'{v}π см³', [f'{2 * r * h}π см³', f'{v // 3}π см³', f'{r * h}π см³'], 2, 'm-str-1')


TEMPLATES = (
    Template('pythagoras', 'math', 'geometry', _geo_pythagoras),
    Template('tri-area', 'math', 'geometry', _geo_triangle_area),
    Template('trapezoid', 'math', 'geometry', _geo_trapezoid),
    Template('rhombus', 'math', 'geometry', _geo_rhombus),
    Template('circle', 'math', 'geometry', _geo_circle),
    Template('vector-dot', 'math', 'geometry', _geo_vector_dot),
    Template('pyramid-vol', 'math', 'geometry', _geo_pyramid_vol),
    Template('cylinder-cone', 'math', 'geometry', _geo_cylinder_cone),
)
