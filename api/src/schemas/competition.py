"""Consent, duel comparison and match history contracts."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from src.core import team as c
from src.schemas.auth import Username
from src.schemas.base import WireModel


class FormulaOption(WireModel):
    formula_id: str
    stem: str
    level: int


class Catalog(WireModel):
    formulas: list[FormulaOption]
    min_seconds: int = c.PRACTICE_MIN_SECONDS
    max_seconds: int = c.PRACTICE_MAX_SECONDS
    max_rounds: int = c.PRACTICE_MAX_ROUNDS


class Invite(WireModel):
    username: Username


class Weaknesses(WireModel):
    formula_ids: list[str] = Field(max_length=1000)


class Peer(WireModel):
    uid: UUID
    callsign: str
    rating: int


class Friends(WireModel):
    incoming: list[Peer]
    outgoing: list[Peer]
    friends: list[Peer]
    weak_formula_ids: list[str]


class RivalStats(WireModel):
    wins: int = 0
    streak: int = 0
    best_streak: int = 0


class DuelHistoryItem(WireModel):
    id: UUID
    played_at: datetime
    format: str
    topic: str | None
    opponent_name: str
    opponent_rating: int | None
    my_score: int
    their_score: int
    delta: int | None
    outcome: Literal['win', 'loss', 'draw']
    answered: int
    mistakes: int
    has_detail: bool


class DuelHistoryList(WireModel):
    matches: list[DuelHistoryItem]


class DuelHistoryRound(WireModel):
    index: int
    stem: str
    expected: str
    formula_id: str | None = None
    my_choice: str | None = None
    my_correct: bool = False
    my_elapsed_ms: int | None = None
    their_choice: str | None = None
    their_correct: bool | None = None
    their_elapsed_ms: int | None = None


class DuelHistoryDetail(WireModel):
    id: UUID
    played_at: datetime
    format: str
    topic: str | None
    opponent_name: str
    my_score: int
    their_score: int
    delta: int | None
    outcome: Literal['win', 'loss', 'draw']
    rounds: list[DuelHistoryRound]


class Encounter(WireModel):
    played_at: datetime
    mode: str | None
    format: str
    topic: str | None
    my_score: int
    their_score: int
    delta: int


class Accuracy(WireModel):
    answered: int = 0
    correct: int = 0


class Subject(WireModel):
    topic: str
    mine: Accuracy
    theirs: Accuracy


class Comparison(WireModel):
    friend: Peer
    me: RivalStats
    them: RivalStats
    draws: int
    history: list[Encounter]
    topics: list[Subject]
    common_formula_ids: list[str]
