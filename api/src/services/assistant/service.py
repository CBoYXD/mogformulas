"""Tutor model selection, competitive play restrictions and one-time companion permits."""

import asyncio
import secrets
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core.config import TutorSettings
from src.core.exceptions import Conflict
from src.schemas.assistant import Connect
from src.services.assistant import providers, sessions
from src.services.assistant.sessions import Expired
from src.services.auth.service import hash_token
from src.services.ratings import minute
from src.services.team.hub import Hub

MAX_PERMITS = 512
PERMIT_SECONDS = 60


@dataclass(frozen=True)
class Owner:
    binding: str
    account: str | None


async def check_battle(uid: str, hub: Hub, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    if hub.is_playing(uid):
        raise Conflict('Під час дуелі допомога ШІ вимкнена. Розберіть завдання після матчу.')
    async with sessionmaker() as db:
        if await minute.is_active(db, UUID(uid)):
            raise Conflict('Під час рейтингової хвилини допомога ШІ вимкнена. Поверніться після фінішу.')


async def connect(context: sessions.SessionContext, data: Connect, owner: Owner) -> dict[str, object]:
    model_ids = await providers.models(data.provider, data.key)
    if owner.account and (model := TutorSettings().school_model):
        if model not in model_ids:
            raise Conflict('Модель школи недоступна. Зверніться до адміністратора.')
        model_ids = [model]
    return sessions.create(context, data, model_ids, owner.binding, owner.account)


def issue_permit(active: dict[str, Owner], owner: Owner) -> str:
    if len(active) >= MAX_PERMITS:
        raise Conflict('Забагато одночасних запитів. Спробуйте за хвилину.')
    token = secrets.token_urlsafe(32)
    active[token] = Owner(hash_token('companion:' + owner.binding), owner.account)
    asyncio.get_running_loop().call_later(PERMIT_SECONDS, active.pop, token, None)
    return token


def consume_permit(active: dict[str, Owner], token: str) -> Owner:
    # A match may have started since the tab requested permission. Consume first to prevent replay.
    owner = active.pop(token, None)
    if not owner:
        raise Expired
    return owner
