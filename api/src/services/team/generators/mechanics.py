import random

from src.services.team.generators.types import Problem, Template


def _mec_uniform(rng: random.Random, _difficulty: str) -> Problem:
    v = rng.randint(4, 24)
    t = rng.randint(3, 14)
    s = v * t
    if rng.random() > 0.5:
        stem = f'Тіло рухається рівномірно зі швидкістю {v} м/с протягом {t} с. Знайдіть шлях (у м)'
        return Problem(stem, str(s), [str(v + t), str(s + v), str(max(1, v // t + 1))], 1, 'p-kin-1')
    stem = f'Тіло подолало {s} м за {t} с. Знайдіть швидкість руху (у м/с)'
    return Problem(stem, str(v), [str(s * t), str(v + t), str(v + 2)], 1, 'p-kin-1')


def _mec_accel(rng: random.Random, _difficulty: str) -> Problem:
    v0 = rng.randint(2, 10)
    a = rng.randint(2, 6)
    t = rng.randint(2, 6) * 2
    s = v0 * t + a * t * t // 2
    stem = (
        f'Тіло з початковою швидкістю {v0} м/с рухається з прискоренням {a} м/с². '
        f'Який шлях воно пройде за {t} с (у м)?'
    )
    return Problem(
        stem, str(s), [str(v0 * t + a * t * t), str(v0 * t + a * t), str(a * t * t // 2)], 2, 'p-kin-3'
    )


def _mec_free_fall(rng: random.Random, _difficulty: str) -> Problem:
    t = rng.randint(2, 6)
    h = 10 * t * t // 2
    stem = f'Тіло вільно падає без початкової швидкості {t} с (g = 10 м/с²). З якої висоти воно падало (у м)?'
    return Problem(stem, str(h), [str(10 * t * t), str(10 * t), str(h + 10)], 2, 'p-kin-8')


def _mec_newton2(rng: random.Random, _difficulty: str) -> Problem:
    m = rng.randint(2, 16)
    a = rng.randint(2, 9)
    f = m * a
    if rng.random() > 0.55:
        stem = f'На тіло масою {m} кг діє сила, що надає йому прискорення {a} м/с². Знайдіть силу (у Н)'
        return Problem(stem, str(f), [str(m + a), str(f + m), str(max(1, f - a))], 1, 'p-dyn-1')
    stem = f'Під дією сили {f} Н тіло рухається з прискоренням {a} м/с². Знайдіть масу тіла (у кг)'
    return Problem(stem, str(m), [str(f * a), str(m + a), str(m + 2)], 1, 'p-dyn-1')


def _mec_hooke(rng: random.Random, _difficulty: str) -> Problem:
    k = rng.randint(2, 9) * 50
    x_cm = rng.randint(2, 8) * 2
    f = k * x_cm // 100
    stem = f'Пружину жорсткістю {k} Н/м стиснули на {x_cm} см. Яка сила пружності виникла (у Н)?'
    return Problem(stem, str(f), [str(k * x_cm), str(f * 10), str(f + k // 10)], 2, 'p-dyn-3')


def _mec_hydrostatic(rng: random.Random, _difficulty: str) -> Problem:
    rho = rng.choice([800, 1000])
    h = rng.randint(2, 9)
    p_kpa = rho * 10 * h // 1000
    stem = f'Знайдіть гідростатичний тиск на глибині {h} м у рідині густиною {rho} кг/м³ (g = 10 м/с², у кПа)'
    return Problem(stem, str(p_kpa), [str(p_kpa * 10), str(max(1, p_kpa // 2)), str(h * 10)], 2, 'p-stat-3')


def _mec_kinetic(rng: random.Random, _difficulty: str) -> Problem:
    m = rng.randint(2, 10) * 2
    v = rng.randint(2, 9)
    ek = m * v * v // 2
    stem = f'Тіло масою {m} кг рухається зі швидкістю {v} м/с. Знайдіть кінетичну енергію (у Дж)'
    return Problem(stem, str(ek), [str(m * v * v), str(m * v // 2), str(m * v)], 2, 'p-cons-4')


def _mec_power_efficiency(rng: random.Random, _difficulty: str) -> Problem:
    a_useful = rng.randint(3, 9) * 20
    eta_pct = rng.choice([50, 60, 75, 80])
    a_total = a_useful * 100 // eta_pct
    stem = f'Корисна робота двигуна {a_useful} Дж, витрачена енергія {a_total} Дж. Знайдіть ККД (у %)'
    return Problem(
        stem,
        str(eta_pct),
        [str(100 - eta_pct), str(min(95, eta_pct + 10)), str(max(15, eta_pct - 15))],
        3,
        'p-cons-6',
    )


TEMPLATES = (
    Template('uniform', 'physics', 'mechanics', _mec_uniform),
    Template('accel', 'physics', 'mechanics', _mec_accel),
    Template('free-fall', 'physics', 'mechanics', _mec_free_fall),
    Template('newton2', 'physics', 'mechanics', _mec_newton2),
    Template('hooke', 'physics', 'mechanics', _mec_hooke),
    Template('hydrostatic', 'physics', 'mechanics', _mec_hydrostatic),
    Template('kinetic', 'physics', 'mechanics', _mec_kinetic),
    Template('power-eff', 'physics', 'mechanics', _mec_power_efficiency),
)
