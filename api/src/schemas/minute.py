"""HTTP data for the timed daily contest."""

from datetime import date
from uuid import UUID

from pydantic import Field

from src.core.ratings import MINUTE_LIMIT
from src.schemas.base import WireModel


class Pick(WireModel):
    day: date
    index: int = Field(ge=0, lt=MINUTE_LIMIT, strict=True)
    choice: int = Field(ge=0, le=3, strict=True)


class Prompt(WireModel):
    text: str
    choices: list[str]


class Review(WireModel):
    formula_id: str | None
    text: str
    given: str
    expected: str


class Attempt(WireModel):
    day: date
    remaining_ms: int
    score: int
    answered: int
    prompt: Prompt | None
    reviews: list[Review]


class Standing(WireModel):
    uid: UUID
    callsign: str
    score: int
    answered: int


class Board(WireModel):
    day: date
    entries: list[Standing]
