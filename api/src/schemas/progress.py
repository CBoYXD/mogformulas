"""Offline-first learning progress sync contracts."""

import json
from datetime import datetime
from typing import Self

from pydantic import Field, model_validator

from src.core.users import MAX_COUNT
from src.schemas.base import WireModel

MAX_PAYLOAD_BYTES = 512 * 1024


class ProgressPayload(WireModel):
    srs: dict[str, dict[str, object]] = Field(default_factory=dict, max_length=2000)
    courses: dict[str, object] = Field(default_factory=dict, max_length=20)
    games: dict[str, object] = Field(default_factory=dict, max_length=20)
    bot_history: list[dict[str, object]] = Field(default_factory=list, max_length=100)
    appearance: dict[str, object] = Field(default_factory=dict, max_length=20)
    studied_count: int | None = Field(default=None, ge=0, le=MAX_COUNT)
    mastered_count: int | None = Field(default=None, ge=0, le=MAX_COUNT)

    @model_validator(mode='after')
    def _check_payload_size(self) -> Self:
        encoded = json.dumps(self.model_dump(mode='json'), separators=(',', ':')).encode('utf-8')
        if len(encoded) > MAX_PAYLOAD_BYTES:
            raise ValueError('Progress payload exceeds 512 KB limit')
        return self


class ProgressState(WireModel):
    srs: dict[str, object] = Field(default_factory=dict)
    courses: dict[str, object] = Field(default_factory=dict)
    games: dict[str, object] = Field(default_factory=dict)
    bot_history: list[dict[str, object]] = Field(default_factory=list)
    appearance: dict[str, object] = Field(default_factory=dict)
    revision: int = 0
    updated_at: datetime | None = None
