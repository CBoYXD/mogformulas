"""Resolve a request into one private deck before entering the synchronous match state machine."""

import secrets
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import NotFound
from src.schemas.team import CustomRoom, RoomSettings
from src.services.competition.comparison import shared_difficulties
from src.services.competition.friends import require_friend
from src.services.team.catalog import CATALOG, exercise
from src.services.team.domain import BattleError, Match, Practice, PracticePlan


async def _common(session: AsyncSession, uid: UUID, peer: UUID) -> list[str]:
    try:
        await require_friend(session, uid, peer)
    except NotFound:
        raise BattleError('friend_required', 'Для цієї дуелі потрібна підтверджена дружба.') from None
    return await shared_difficulties(session, uid, peer)


async def prepare(session: AsyncSession, uid: UUID, settings: RoomSettings) -> PracticePlan:
    rng = secrets.SystemRandom()
    invited = None
    if isinstance(settings, CustomRoom):
        keys = settings.formula_ids
        if len(keys) != len(set(keys)) or any(key not in CATALOG for key in keys):
            raise BattleError('bad_formulas', 'Оберіть різні формули з каталогу.')
        if settings.rounds > len(keys):
            raise BattleError('bad_rounds', 'Оберіть щонайменше одну формулу на кожний раунд.')
        chosen = rng.sample(keys, settings.rounds)
    else:
        invited = str(settings.friend_id)
        common = await _common(session, uid, settings.friend_id)
        if settings.rounds > len(common):
            raise BattleError('few_weaknesses', 'Бракує спільних складних формул. Зменште кількість раундів.')
        chosen = common[: settings.rounds]
        rng.shuffle(chosen)
    return PracticePlan(
        practice=Practice(
            kind=settings.kind,
            seconds=settings.seconds,
            formula_ids=tuple(sorted(chosen)),
            invited_id=invited,
        ),
        questions=tuple(exercise(key, rng) for key in chosen),
        topic='formulas',
    )


async def validate_invitation(session: AsyncSession, uid: str, match: Match) -> None:
    """Check the invitation again after the room wait. Revoked consent cannot start a duel."""
    rules = match.practice
    if not rules or not rules.invited_id or match.host_id is None:
        return
    if uid not in (rules.invited_id, match.host_id):
        raise BattleError('not_joinable', 'Цю кімнату створено для іншого гравця.')
    common = await _common(session, UUID(rules.invited_id), UUID(match.host_id))
    if not set(rules.formula_ids).issubset(common):
        raise BattleError('stale_topics', 'Список складних формул змінився. Створіть кімнату ще раз.')
