"""Bounded requests for an educational, text-only reply. Never put credentials in a query string."""

import base64
import binascii
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator


class Provider(StrEnum):
    OPENAI = 'openai'
    CLAUDE = 'claude'
    GEMINI = 'gemini'
    OLLAMA = 'ollama'


class RequestBody(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class Redeem(RequestBody):
    code: str = Field(pattern=r'^mog-[a-zA-Z0-9_-]{16}$', repr=False)


class Permit(RequestBody):
    permit: str = Field(pattern=r'^[a-zA-Z0-9_-]{43}$', repr=False)


class Connect(RequestBody):
    provider: Provider
    key: SecretStr | None = Field(default=None, exclude=True, repr=False)

    @model_validator(mode='after')
    def check_key(self) -> Connect:
        value = self.key.get_secret_value() if self.key else ''
        if self.provider is Provider.OLLAMA:
            if value:
                raise ValueError('Ollama needs no key')
        elif not 8 <= len(value) <= 512 or not all(33 <= ord(c) <= 126 for c in value):
            raise ValueError('Invalid key')
        return self


class Exchange(RequestBody):
    question: str = Field(min_length=1, max_length=2000)
    reply: str = Field(min_length=1, max_length=4000)


class Ask(RequestBody):
    model: str = Field(min_length=1, max_length=160)
    style: Literal['simple', 'detail', 'brief'] = 'simple'
    mode: Literal['explain', 'memory', 'mistake', 'practice', 'plan', 'check', 'socratic'] = 'explain'
    question: str = Field(min_length=1, max_length=2000)
    context: str = Field(default='', max_length=3000)
    history: list[Exchange] = Field(default_factory=list, max_length=4)
    photo: str | None = Field(default=None, max_length=1_400_000, repr=False)

    @field_validator('photo')
    @classmethod
    def jpeg_only(cls, photo: str | None) -> str | None:
        if photo is not None:
            try:
                image = base64.b64decode(photo, validate=True)
            except ValueError, binascii.Error:
                raise ValueError('Invalid photo') from None
            if not (image.startswith(b'\xff\xd8\xff') and image.endswith(b'\xff\xd9')):
                raise ValueError('Expected a JPEG')
        return photo
