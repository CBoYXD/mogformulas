"""Online match wire types, mirrored in frontend/src/types/battle.ts."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import ConfigDict, Field

from src.core import team as c
from src.schemas.base import WireModel


class TeamView(WireModel):
    id: str
    name: str
    color_hex: str
    bg_class: str
    score: int
    seat_count: int


class SeatView(WireModel):
    seat_index: int
    callsign: str
    team_id: str
    tier_key: str
    tier_name: str
    rating_points: int
    ready: bool
    connected: bool
    is_host: bool
    is_you: bool
    score: int


class ChoiceView(WireModel):
    id: str
    label: str


class SeatAnswerView(WireModel):
    seat_index: int
    answered: bool
    # Revealed only after the round closes.
    correct: bool | None = None
    points: int | None = None


class RoundView(WireModel):
    index: int
    total: int
    id: str
    stem: str
    choices: list[ChoiceView]
    deadline_in_ms: int
    revealed: bool
    correct_choice_id: str | None
    my_choice_id: str | None
    excluded_choice_id: str | None = None
    seat_answers: list[SeatAnswerView] = Field(default_factory=list)


class ResultSeatView(WireModel):
    seat_index: int
    team_id: str
    score: int
    rating_delta: int
    rating_after: int


class ResultView(WireModel):
    winner_team_id: str | None
    seats: list[ResultSeatView]


class ReviewView(WireModel):
    stem: str
    given: str | None
    expected: str
    formula_id: str | None
    elapsed_ms: int


class LootDropView(WireModel):
    id: str
    kind: c.LootKind
    start_ms: int
    duration_ms: int
    lane: int


class LootWaveView(WireModel):
    id: str
    elapsed_ms: int
    drops: list[LootDropView]
    taken: list[str]
    boost_left_ms: int


class TreasureView(WireModel):
    deadline_in_ms: int
    progress: int
    correct: int
    answered: int
    waves: int
    retry: bool
    done: bool
    wave: LootWaveView | None


class PracticeRequest(WireModel):
    model_config = ConfigDict(extra='forbid')

    seconds: int = Field(strict=True, ge=c.PRACTICE_MIN_SECONDS, le=c.PRACTICE_MAX_SECONDS)
    rounds: int = Field(strict=True, ge=1, le=c.PRACTICE_MAX_ROUNDS)


class CustomRoom(PracticeRequest):
    kind: Literal['custom']
    formula_ids: list[str] = Field(min_length=1, max_length=c.PRACTICE_MAX_ROUNDS)


class WeaknessRoom(PracticeRequest):
    kind: Literal['weakness']
    friend_id: UUID


RoomSettings = Annotated[CustomRoom | WeaknessRoom, Field(discriminator='kind')]


class PracticeView(WireModel):
    kind: str
    seconds: int
    rounds: int
    formula_ids: list[str]
    ranked: Literal[False] = False


class BattleView(WireModel):
    settings: PracticeView | None = Field(default=None, exclude_if=lambda settings: settings is None)
    room_code: str
    seed: int
    format: str | None = None
    mode: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    elo_multiplier: float = 1.0
    origin: str | None = None
    status: str
    cancel_reason: str | None = None
    seats: list[SeatView] = Field(default_factory=list)
    teams: list[TeamView] = Field(default_factory=list)
    round: RoundView | None = None
    treasure: TreasureView | None = None
    result: ResultView | None = None
    reviews: list[ReviewView] = Field(default_factory=list)
    # Remaining time of the waiting room or of the failed-settlement window.
    deadline_in_ms: int | None = None
    settle_retryable: bool = False
    you_seat_index: int | None = None
    server_now: int


class QueueView(WireModel):
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY
    elo_multiplier: float = 1.0
    expires_in_ms: int
    server_now: int
