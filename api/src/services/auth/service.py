import asyncio
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import get_settings
from src.core.exceptions import Conflict, NotAuthenticated
from src.crud import auth as repo
from src.crud import users as users_repo
from src.models.users import User
from src.schemas.auth import LoginRequest, RegisterRequest
from src.schemas.users import PlayerAccount
from src.services.auth import passwords
from src.services.users import build_account

SESSION_COOKIE = 'session'
TOKEN_BYTES = 32
USERNAME_TAKEN = 'Цей логін уже зайнятий'
BAD_CREDENTIALS = 'Невірний логін або пароль'


def session_max_age() -> int:
    """Session and cookie lifetime in seconds."""
    return get_settings().session_ttl_days * 24 * 60 * 60


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def create_session(session: AsyncSession, user_id: UUID) -> str:
    """Store a new session and return the raw token for the cookie. The caller commits."""
    now = datetime.now(UTC)
    # Opportunistic cleanup: drop this user's expired sessions.
    await repo.delete_expired_sessions(session, user_id, now)
    token = secrets.token_urlsafe(TOKEN_BYTES)
    repo.add_session(
        session,
        token_hash=hash_token(token),
        user_id=user_id,
        expires_at=now + timedelta(seconds=session_max_age()),
    )
    return token


async def get_user_by_token(session: AsyncSession, token: str | None) -> User | None:
    """The user owning a live session token, or None."""
    if not token:
        return None
    return await repo.get_session_user(session, hash_token(token), datetime.now(UTC))


async def _establish(session: AsyncSession, user: User) -> tuple[PlayerAccount, str]:
    token = await create_session(session, user.id)
    account = await build_account(session, user)
    await session.commit()
    return account, token


async def register(session: AsyncSession, data: RegisterRequest) -> tuple[PlayerAccount, str]:
    if await users_repo.get_by_username(session, data.username):
        raise Conflict(USERNAME_TAKEN)
    password_hash = await asyncio.to_thread(passwords.hash_password, data.password)
    try:
        user = await users_repo.create_user(
            session, username=data.username, password_hash=password_hash, callsign=data.callsign
        )
    except IntegrityError:
        # Lost a race with a concurrent registration of the same username.
        await session.rollback()
        raise Conflict(USERNAME_TAKEN) from None
    return await _establish(session, user)


async def login(session: AsyncSession, data: LoginRequest) -> tuple[PlayerAccount, str]:
    user = await users_repo.get_by_username(session, data.username)
    stored = user.password_hash if user else passwords.dummy_hash()
    valid = await asyncio.to_thread(passwords.verify_password, data.password, stored)
    if user is None or not valid:
        raise NotAuthenticated(BAD_CREDENTIALS)
    return await _establish(session, user)


async def logout(session: AsyncSession, token: str | None) -> None:
    if token:
        await repo.delete_session(session, hash_token(token))
        await session.commit()
