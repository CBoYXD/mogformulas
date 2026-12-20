"""Allowed rules for both room creation and matchmaking, including non-HTTP callers."""

from src.core import team as c
from src.services.team.domain import BattleError


def match_format(value: object) -> str:
    if not isinstance(value, str) or value not in c.FORMAT_SEATS:
        raise BattleError('bad_format', 'Невідомий формат матчу.')
    return value


def mode(value: object) -> str:
    if not isinstance(value, str) or value not in c.WORLD_MODES:
        raise BattleError('bad_mode', 'Невідомий режим гри.')
    return value


def topic(value: object) -> str:
    if not isinstance(value, str) or value not in c.DUEL_TOPICS:
        raise BattleError('bad_topic', 'Невідома тема дуелі.')
    return value


def difficulty(value: object) -> str:
    if not isinstance(value, str) or value not in c.DIFFICULTIES:
        raise BattleError('bad_difficulty', 'Невідома складність.')
    return value
