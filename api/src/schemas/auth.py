from typing import Annotated, Any

from pydantic import BeforeValidator, Field

from src.core.users import USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH, USERNAME_PATTERN
from src.schemas.base import WireModel
from src.schemas.users import Callsign

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128


def clean_username(value: Any) -> Any:
    return value.strip().lower() if isinstance(value, str) else value


Username = Annotated[
    str,
    BeforeValidator(clean_username),
    Field(min_length=USERNAME_MIN_LENGTH, max_length=USERNAME_MAX_LENGTH, pattern=USERNAME_PATTERN),
]


class RegisterRequest(WireModel):
    username: Username
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)
    callsign: Callsign


class LoginRequest(WireModel):
    # Not format-checked: a malformed login is just a failed login.
    username: Annotated[str, BeforeValidator(clean_username), Field(max_length=USERNAME_MAX_LENGTH)]
    password: str = Field(max_length=PASSWORD_MAX_LENGTH)
