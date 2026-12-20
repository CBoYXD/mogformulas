from typing import Annotated

from fastapi import Depends, Request

from src.api.dependencies.database import DbSession
from src.core.exceptions import NotAuthenticated
from src.models.users import User
from src.services.auth.service import SESSION_COOKIE, get_user_by_token


async def optional_user(request: Request, session: DbSession) -> User | None:
    """The cookie owns the identity. The optional tab guard can only reject an outdated account."""
    user = await get_user_by_token(session, request.cookies.get(SESSION_COOKIE))
    expected = request.headers.get('x-mog-account')
    if expected is not None and (user is None or expected != str(user.id)):
        raise NotAuthenticated
    return user


OptionalUser = Annotated[User | None, Depends(optional_user)]


async def get_current_user(user: OptionalUser) -> User:
    if user is None:
        raise NotAuthenticated
    return user


async def guard_logout(request: Request, session: DbSession) -> None:
    if 'x-mog-account' in request.headers:
        await optional_user(request, session)


CurrentUser = Annotated[User, Depends(get_current_user)]
