import random

from src.services.team.generators.types import Problem, Template


def _te_first_law(rng: random.Random, _difficulty: str) -> Problem:
    du = rng.randint(10, 45) * 10
    work = rng.randint(5, 25) * 10
    q = du + work
    stem = (
        f'Газ отримав {q} Дж теплоти і виконав роботу {work} Дж. '
        'На скільки змінилась внутрішня енергія ΔU (у Дж)?'
    )
    return Problem(stem, str(du), [str(q + work), str(du + 20), str(abs(du - 30) or 15)], 2, 'p-th-4')


def _te_carnot(rng: random.Random, _difficulty: str) -> Problem:
    t2 = rng.choice([300, 360])
    eta_pct = rng.choice([25, 40, 50, 60])
    t1 = round(t2 / (1 - eta_pct / 100))
    stem = (
        f'Ідеальна теплова машина працює між нагрівником {t1} К і холодильником {t2} К. '
        'Знайдіть максимальний ККД (у %)'
    )
    return Problem(
        stem,
        str(eta_pct),
        [str(100 - eta_pct), str(min(95, eta_pct + 15)), str(max(10, eta_pct - 10))],
        3,
        'p-th-5',
    )


def _te_ohm(rng: random.Random, _difficulty: str) -> Problem:
    i = rng.randint(2, 12)
    r = rng.randint(3, 15)
    u = i * r
    if rng.random() > 0.5:
        stem = f'Напруга на резисторі опором {r} Ом дорівнює {u} В. Знайдіть силу струму (у А)'
        return Problem(stem, str(i), [str(u * r), str(i + 2), str(r)], 1, 'p-dc-2')
    stem = f'По резистору опором {r} Ом тече струм {i} А. Знайдіть напругу на ньому (у В)'
    return Problem(stem, str(u), [str(i + r), str(u + r), str(max(1, r // i + 2))], 1, 'p-dc-2')


def _te_resistors(rng: random.Random, difficulty: str) -> Problem:
    if difficulty == 'easy' or rng.random() > 0.6:
        r1, r2 = rng.randint(4, 18), rng.randint(4, 18)
        stem = f'Два резистори {r1} Ом і {r2} Ом з’єднано послідовно. Знайдіть загальний опір (у Ом)'
        return Problem(
            stem, str(r1 + r2), [str(r1 * r2), str(abs(r1 - r2) + 2), str(r1 + r2 + 4)], 1, 'p-dc-14'
        )
    r_eq = rng.randint(2, 6)
    r1 = r_eq * 2
    stem = f'Два однакові резистори по {r1} Ом з’єднано паралельно. Знайдіть загальний опір (у Ом)'
    return Problem(stem, str(r_eq), [str(r1 * 2), str(r1), str(r_eq + 2)], 2, 'p-dc-4')


def _te_joule_lenz(rng: random.Random, _difficulty: str) -> Problem:
    i = rng.randint(2, 5)
    r = rng.randint(3, 10)
    t = rng.randint(2, 6)
    q = i * i * r * t
    stem = (
        f'По провіднику опором {r} Ом тече струм {i} А протягом {t} с. '
        'Яка кількість теплоти виділиться (у Дж)?'
    )
    return Problem(stem, str(q), [str(i * r * t), str(i * i * r), str(q + r * t)], 2, 'p-dc-5')


def _te_capacitor(rng: random.Random, _difficulty: str) -> Problem:
    c = rng.randint(2, 8) * 2
    u = rng.randint(2, 5) * 10
    w = c * u * u // 2
    stem = f'Конденсатор ємністю {c} мкФ заряджено до напруги {u} В. Знайдіть його енергію (у мкДж)'
    return Problem(stem, str(w), [str(c * u * u), str(c * u // 2), str(c * u)], 3, 'p-es-5')


def _te_thin_lens(rng: random.Random, _difficulty: str) -> Problem:
    d, f, big_f = rng.choice([(30, 60, 20), (20, 20, 10), (15, 30, 10), (24, 40, 15), (30, 30, 15)])
    stem = (
        f'Предмет на відстані {d} см від збиральної лінзи, дійсне зображення на відстані {f} см. '
        'Знайдіть фокусну відстань F (у см)'
    )
    return Problem(stem, str(big_f), [str(d + f), str((d + f) // 2), str(abs(f - d) or 5)], 3, 'p-opt-2')


def _te_decay(rng: random.Random, _difficulty: str) -> Problem:
    t_half = rng.randint(2, 6)
    steps = rng.randint(2, 4)
    t = t_half * steps
    mult = 2**steps
    n0 = rng.randint(2, 6) * mult
    n = n0 // mult
    stem = (
        f'Період піврозпаду ізотопу {t_half} діб. Скільки з {n0} млн ядер залишиться через {t} діб (у млн)?'
    )
    return Problem(stem, str(n), [str(n0 // steps), str(n * 2), str(max(1, n - 1))], 2, 'p-rq-5')


TEMPLATES = (
    Template('first-law', 'physics', 'thermo_electro', _te_first_law),
    Template('carnot', 'physics', 'thermo_electro', _te_carnot),
    Template('ohm', 'physics', 'thermo_electro', _te_ohm),
    Template('resistors', 'physics', 'thermo_electro', _te_resistors),
    Template('joule-lenz', 'physics', 'thermo_electro', _te_joule_lenz),
    Template('capacitor', 'physics', 'thermo_electro', _te_capacitor),
    Template('thin-lens', 'physics', 'thermo_electro', _te_thin_lens),
    Template('decay', 'physics', 'thermo_electro', _te_decay),
)
