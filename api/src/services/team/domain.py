"""Battle domain: plain data for queued players, seats, rounds, matches and settled results. No I/O."""

from collections import deque
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Literal

from src.core import team as c
from src.schemas.ratings import DuelReview
from src.services.team.questions import Question


class BattleError(Exception):
    """A rejected command. `code` is stable for clients to branch on; `message` is Ukrainian display text."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class Status(StrEnum):
    WAITING = 'waiting'  # roster or readiness incomplete
    PLAYING = 'playing'
    SETTLING = 'settling'  # final result is being written to Postgres
    FAILED = 'failed'  # settlement did not commit; retryable until the failed deadline
    FINISHED = 'finished'  # committed; only Postgres knows it now
    CANCELLED = 'cancelled'  # terminal, no rating change


class Origin(StrEnum):
    QUEUE = 'queue'  # formed by matchmaking; no code, starts once everyone is ready
    FRIEND = 'friend'  # created by a player and joined with the room code


class CancelReason(StrEnum):
    PLAYER_LEFT = 'player_left'
    NOT_READY = 'not_ready'
    EXPIRED = 'expired'
    DISCONNECTED = 'disconnected'
    SETTLE_EXPIRED = 'settle_expired'


def tier_for(rating_points: int) -> tuple[str, str]:
    """(key, Ukrainian name) of the highest tier the rating reaches."""
    key, name = c.RATING_TIERS[0][1], c.RATING_TIERS[0][2]
    for threshold, tier_key, tier_name in c.RATING_TIERS:
        if rating_points >= threshold:
            key, name = tier_key, tier_name
    return key, name


@dataclass(frozen=True)
class Profile:
    """A signed-in account as the server knows it. Everything here is read from Postgres, never the client."""

    user_id: str
    callsign: str
    rating_points: int
    tier_key: str
    tier_name: str

    @classmethod
    def for_player(cls, uid: str, callsign: str, rating_points: int) -> Profile:
        tier, name = tier_for(rating_points)
        return cls(uid, callsign, rating_points, tier, name)


@dataclass
class QueueEntry:
    profile: Profile
    format: str
    joined_ms: int
    expires_ms: int
    mode: str = 'sapper'
    topic: str = 'all'
    difficulty: str = 'medium'


@dataclass
class Seat:
    user_id: str
    callsign: str
    team_id: str
    tier_key: str
    tier_name: str
    rating_points: int
    ready: bool = False
    connected: bool = True
    score: int = 0
    streak: int = 0


@dataclass(frozen=True)
class Answer:
    choice_id: str | None  # None: the round timed out for this seat
    correct: bool
    points: int
    elapsed_ms: int = 0


@dataclass
class Round:
    id: str
    index: int
    question: Question
    choices: tuple[tuple[str, str], ...]  # (opaque choice id, label) in display order
    correct_choice_id: str
    deadline_ms: int
    answers: dict[str, Answer] = field(default_factory=dict)
    hints: dict[str, str] = field(default_factory=dict)  # user ID to privately excluded choice ID
    reveal_until_ms: int | None = None

    @property
    def revealed(self) -> bool:
        return self.reveal_until_ms is not None


@dataclass(frozen=True)
class LootDrop:
    id: str
    kind: c.LootKind
    start_ms: int
    duration_ms: int
    lane: int


@dataclass
class LootWave:
    id: str
    started_ms: int
    drops: tuple[LootDrop, ...]
    taken: set[str] = field(default_factory=set)
    boost_until_ms: int = 0


@dataclass(frozen=True)
class Retry:
    question: Question
    after_answers: int
    previous_position: int


@dataclass
class TreasureSeat:
    round: Round | None = None
    started_ms: int = 0
    wave: LootWave | None = None
    next_fresh: int = 0
    retries: deque[Retry] = field(default_factory=deque)
    retry: bool = False
    answered: int = 0
    correct: int = 0
    waves: int = 0
    done: bool = False

    @property
    def progress(self) -> int:
        return self.correct - self.waves * c.TREASURE_REQUIRED


@dataclass
class Treasure:
    deadline_ms: int
    layout_seed: int
    players: dict[str, TreasureSeat]


@dataclass(frozen=True)
class SeatResult:
    user_id: str
    team_id: str
    score: int
    rating_delta: int
    rating_after: int


@dataclass(frozen=True)
class Result:
    """A committed outcome. `winner_team_id` is None for a draw."""

    winner_team_id: str | None
    team_scores: dict[str, int]
    seats: tuple[SeatResult, ...]


@dataclass(frozen=True)
class ReplayStep:
    elapsed_ms: int
    choice: int | None


@dataclass(frozen=True)
class Practice:
    kind: Literal['custom', 'weakness', 'ghost']
    seconds: int
    formula_ids: tuple[str, ...] = ()
    invited_id: str | None = None
    replay: tuple[ReplayStep, ...] = ()


@dataclass(frozen=True)
class PracticePlan:
    practice: Practice
    questions: tuple[Question, ...]
    topic: str
    ghost: Profile | None = None
    difficulty: str = c.DEFAULT_DIFFICULTY


@dataclass
class Match:
    room_code: str
    seed: int
    format: str
    origin: Origin
    host_id: str | None
    status: Status
    seats: list[Seat]
    questions: tuple[Question, ...]
    created_ms: int
    # Waiting-room deadline (`WAITING`) or failed-settlement deadline (`FAILED`).
    deadline_ms: int | None
    round: Round | None = None
    # Bumped on every phase change so a stale timer can tell it is out of date.
    phase_seq: int = 0
    mode: str = 'sapper'
    topic: str = 'all'
    difficulty: str = 'medium'
    cancel_reason: str | None = None
    result: Result | None = None
    reviews: dict[str, list[DuelReview]] = field(default_factory=dict)
    treasure: Treasure | None = None
    practice: Practice | None = None

    def seat_of(self, user_id: str) -> Seat | None:
        return next((seat for seat in self.seats if seat.user_id == user_id), None)

    def team_score(self, team_id: str) -> int:
        return sum(seat.score for seat in self.seats if seat.team_id == team_id)

    def team_size(self, team_id: str) -> int:
        return sum(1 for seat in self.seats if seat.team_id == team_id)

    @property
    def invited_id(self) -> str | None:
        return self.practice.invited_id if self.practice else None

    @property
    def terminal(self) -> bool:
        return self.status in (Status.FINISHED, Status.CANCELLED)

    def expired(self, now: int) -> bool:
        # The phase task can wake after a command with the same timestamp.
        return self.deadline_ms is not None and now >= self.deadline_ms
