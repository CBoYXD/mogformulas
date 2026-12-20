"""Competitive season, consent, duel comparison and private recording contracts."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from src.core import team as c
from src.schemas.auth import Username
from src.schemas.base import WireModel

type League = Literal['bronze', 'silver', 'gold', 'diamond', 'grandmaster']


class FormulaOption(WireModel):
    formula_id: str
    stem: str
    level: int


class Catalog(WireModel):
    formulas: list[FormulaOption]
    min_seconds: int = c.PRACTICE_MIN_SECONDS
    max_seconds: int = c.PRACTICE_MAX_SECONDS
    max_rounds: int = c.PRACTICE_MAX_ROUNDS


class SeasonStanding(WireModel):
    place: int
    callsign: str
    league: League
    points: int
    wins: int
    draws: int
    losses: int
    matches: int
    is_you: bool


class Season(WireModel):
    id: str
    starts_at: datetime
    ends_at: datetime
    previous_id: str
    next_id: str | None
    board: list[SeasonStanding]
    me: SeasonStanding | None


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


class Sharing(WireModel):
    shared: bool = Field(strict=True)


class Recording(WireModel):
    id: UUID
    played_at: datetime
    topic: str
    rounds: int
    seconds: int
    score: int
    shared: bool


class Recordings(WireModel):
    recordings: list[Recording]


class RivalStats(WireModel):
    wins: int = 0
    streak: int = 0
    best_streak: int = 0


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
    recordings: list[Recording]
