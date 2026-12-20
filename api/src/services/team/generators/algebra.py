import math
import random

from src.services.team.generators.types import Problem, Template


def _alg_discriminant(rng: random.Random, difficulty: str) -> Problem:
    a = 1 if difficulty == 'easy' else rng.randint(1, 3)
    b = rng.randint(3, 9) * rng.choice([-1, 1])
    c = rng.randint(-6, 6)
    if c == 0:
        c = 2
    d = b * b - 4 * a * c
    sign_b = f'+ {b}' if b >= 0 else f'− {abs(b)}'
    sign_c = f'+ {c}' if c >= 0 else f'− {abs(c)}'
    coef_a = '' if a == 1 else str(a)
    stem = f'Знайдіть дискримінант квадратного рівняння {coef_a}x² {sign_b}x {sign_c} = 0'
    return Problem(stem, str(d), [str(b * b + 4 * a * c), str(b - 4 * a * c), str(d + 4)], 1, 'm-quad-1')


def _alg_vieta(rng: random.Random, difficulty: str) -> Problem:
    lim = 6 if difficulty == 'easy' else 10
    x1 = rng.randint(-lim, lim)
    x2 = rng.randint(-lim, lim)
    b = -(x1 + x2)
    c = x1 * x2
    ask_sum = rng.random() > 0.45
    sign_b = f'+ {b}' if b >= 0 else f'− {abs(b)}'
    sign_c = f'+ {c}' if c >= 0 else f'− {abs(c)}'
    ans = x1 + x2 if ask_sum else c
    kind = 'суму коренів x₁ + x₂' if ask_sum else 'добуток коренів x₁ · x₂'
    stem = f'Знайдіть {kind} рівняння x² {sign_b}x {sign_c} = 0'
    other = c if ask_sum else x1 + x2
    return Problem(
        stem, str(ans), [str(-ans), str(other), str(ans + 2)], 1, 'm-quad-4' if ask_sum else 'm-quad-5'
    )


def _alg_diff_squares(rng: random.Random, difficulty: str) -> Problem:
    a = rng.randint(11, 20 if difficulty == 'easy' else 32)
    b = rng.randint(2, a - 2)
    ans = (a - b) * (a + b)
    stem = f'Обчисліть за формулою скороченого множення: {a}² − {b}²'
    return Problem(stem, str(ans), [str((a - b) ** 2), str(a * a + b * b), str(2 * (a - b))], 1, 'm-fsu-3')


def _alg_arith_nth(rng: random.Random, difficulty: str) -> Problem:
    a1 = rng.randint(-4, 12)
    d = rng.randint(2, 7)
    n = rng.randint(6, 12 if difficulty == 'easy' else 18)
    an = a1 + (n - 1) * d
    stem = f'Арифметична прогресія: a₁ = {a1}, d = {d}. Знайдіть {n}-й член aₙ'
    return Problem(stem, str(an), [str(a1 + n * d), str(a1 + (n - 2) * d), str(an + d)], 2, 'm-prog-1')


def _alg_arith_sum(rng: random.Random, _difficulty: str) -> Problem:
    a1 = rng.randint(2, 10)
    d = rng.randint(2, 6) * 2
    n = rng.randint(4, 9)
    an = a1 + (n - 1) * d
    s_n = (a1 + an) * n // 2
    stem = f'Арифметична прогресія: a₁ = {a1}, aₙ = {an}, кількість членів n = {n}. Знайдіть суму Sₙ'
    return Problem(stem, str(s_n), [str((a1 + an) * n), str(s_n + n), str(a1 * n)], 2, 'm-prog-3')


def _alg_geom_sum(rng: random.Random, _difficulty: str) -> Problem:
    denom = rng.choice([2, 3, 4])
    k = rng.randint(2, 9)
    b1 = k * (denom - 1)
    total = k * denom
    stem = f'Нескінченно спадна геометрична прогресія: b₁ = {b1}, q = 1/{denom}. Знайдіть суму S'
    return Problem(stem, str(total), [str(b1 * denom), str(total + denom), str(b1)], 2, 'm-prog-8')


def _alg_log(rng: random.Random, difficulty: str) -> Problem:
    base = rng.choice([2, 3, 5] if difficulty == 'easy' else [2, 3, 4, 5, 6])
    exp = rng.randint(2, 5 if base == 2 else 4)
    val = base**exp
    stem = f'Обчисліть значення логарифма: $\\log_{{{base}}}({val})$'
    return Problem(stem, str(exp), [str(exp + 1), str(max(1, exp - 1)), str(val // base)], 2, 'm-exp-2')


def _alg_derivative(rng: random.Random, difficulty: str) -> Problem:
    a = rng.randint(2, 6)
    b = rng.randint(1, 9)
    c = rng.randint(1, 9)
    x0 = rng.randint(1, 4 if difficulty == 'easy' else 6)
    ans = 2 * a * x0 + b
    stem = f'Знайдіть значення похідної f′({x0}) для функції f(x) = {a}x² + {b}x − {c}'
    return Problem(
        stem, str(ans), [str(a * x0 + b), str(2 * a * x0), str(a * x0 * x0 + b * x0)], 3, 'm-der-2'
    )


def _alg_combinations(rng: random.Random, difficulty: str) -> Problem:
    n = rng.randint(5, 8 if difficulty == 'easy' else 10)
    k = rng.choice([2, 3])
    ans = math.comb(n, k)
    stem = f'Скількома способами можна скласти групу з {k} осіб серед {n} кандидатів (Cₙᵏ)?'
    return Problem(stem, str(ans), [str(n * (n - 1)), str(n * k), str(ans + n)], 3, 'm-comb-3')


TEMPLATES = (
    Template('discriminant', 'math', 'algebra', _alg_discriminant),
    Template('vieta', 'math', 'algebra', _alg_vieta),
    Template('diff-squares', 'math', 'algebra', _alg_diff_squares),
    Template('arith-nth', 'math', 'algebra', _alg_arith_nth),
    Template('arith-sum', 'math', 'algebra', _alg_arith_sum),
    Template('geom-sum', 'math', 'algebra', _alg_geom_sum),
    Template('log-eval', 'math', 'algebra', _alg_log),
    Template('derivative', 'math', 'algebra', _alg_derivative),
    Template('combinations', 'math', 'algebra', _alg_combinations),
)
