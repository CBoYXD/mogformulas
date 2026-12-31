"""Only provider names leave the API. Bind encrypted values to their account and revision."""

from uuid import UUID, uuid4

from cryptography.fernet import Fernet, InvalidToken
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import TutorSettings
from src.core.exceptions import Conflict
from src.crud import assistant as repo
from src.schemas.assistant import Connect, Provider
from src.services.assistant.sessions import Disabled, Expired


def cipher() -> Fernet:
    try:
        return Fernet(TutorSettings().encryption_key.get_secret_value())
    except ValueError:
        raise Disabled('На сервері не налаштовано шифрування ключів.') from None


async def saved(db: AsyncSession, uid: str) -> list[str]:
    return await repo.saved(db, UUID(uid))


async def save(db: AsyncSession, uid: str, data: Connect) -> UUID:
    revision = uuid4()
    prefix = f'{uid}:{data.provider}:{revision}:'
    ciphertext = cipher().encrypt((prefix + data.key.get_secret_value()).encode())
    await repo.upsert(db, UUID(uid), data.provider, revision, ciphertext)
    await db.commit()
    return revision


async def load(
    db: AsyncSession, uid: str, provider: Provider, revision: UUID | None = None
) -> tuple[SecretStr, UUID]:
    row = await repo.get(db, UUID(uid), provider)
    if not row or (revision and revision != row.revision):
        raise Expired
    prefix = f'{uid}:{provider}:{row.revision}:'
    try:
        value = cipher().decrypt(row.ciphertext).decode()
        if not value.startswith(prefix):
            raise InvalidToken
    except InvalidToken, UnicodeError:
        raise Conflict('Не вдалося прочитати ключ. Збережіть його ще раз або видаліть.') from None
    await db.commit()  # release the database connection before waiting on an external provider
    return SecretStr(value[len(prefix) :]), row.revision


async def check_revision(db: AsyncSession, uid: str, provider: Provider, revision: UUID) -> None:
    if await repo.revision(db, UUID(uid), provider) != revision:
        raise Expired


async def remove(db: AsyncSession, uid: str, provider: Provider) -> None:
    await repo.remove(db, UUID(uid), provider)
    await db.commit()
