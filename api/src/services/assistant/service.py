"""Tutor model selection and competitive play restrictions."""

from dataclasses import dataclass
from uuid import UUID

from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core.config import TutorSettings
from src.core.exceptions import Conflict
from src.schemas.assistant import Connect, Provider
from src.services.assistant import providers, sessions
from src.services.assistant.sessions import Disabled
from src.services.ratings import minute
from src.services.team.hub import Hub


@dataclass(frozen=True)
class Owner:
    binding: str
    account: str | None


def server_config() -> tuple[Connect, str] | None:
    cfg = TutorSettings()
    raw_provider = cfg.provider.strip().lower()
    raw_key = cfg.api_key.strip()
    if not (raw_provider and raw_key and cfg.model):
        return None
    try:
        provider = Provider(raw_provider)
        connection = Connect(provider=provider, key=SecretStr(raw_key))
    except ValueError:
        return None
    model = providers.model_id(provider, cfg.model.strip())
    return (connection, model) if model else None


async def check_battle(uid: str, hub: Hub, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    if hub.is_playing(uid):
        raise Conflict('Під час дуелі допомога ШІ вимкнена. Розберіть завдання після матчу.')
    async with sessionmaker() as db:
        if await minute.is_active(db, UUID(uid)):
            raise Conflict('Під час рейтингової хвилини допомога ШІ вимкнена. Поверніться після фінішу.')


async def connect(context: sessions.SessionContext, data: Connect, owner: Owner) -> dict[str, object]:
    model_ids = await providers.models(data.provider, data.key)
    return sessions.create(context, data, model_ids, owner.binding, owner.account, is_server=False)


async def connect_server(context: sessions.SessionContext, owner: Owner) -> dict[str, object]:
    cfg = server_config()
    if cfg is None:
        raise Disabled('ШІ-репетитор не налаштований на сервері.')
    connection, model = cfg
    return sessions.create(context, connection, [model], owner.binding, owner.account, is_server=True)
