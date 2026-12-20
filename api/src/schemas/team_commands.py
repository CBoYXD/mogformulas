"""Typed intents consumed by the battle hub. No transport or persistence dependency."""

from dataclasses import dataclass
from uuid import UUID

from src.core import team as c
from src.schemas.team import RoomSettings


@dataclass(frozen=True)
class Hello:
    # Never an identity source. A new tab can reject a handshake if its shared cookie changed.
    expected_uid: str | None = None


@dataclass(frozen=True)
class QueueJoin:
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY


@dataclass(frozen=True)
class QueueLeave:
    pass


@dataclass(frozen=True)
class CreateRoom:
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY
    settings: RoomSettings | None = None


@dataclass(frozen=True)
class PlayGhost:
    recording_id: UUID


@dataclass(frozen=True)
class JoinRoom:
    code: str


@dataclass(frozen=True)
class SwitchTeam:
    team_id: str


@dataclass(frozen=True)
class SetReady:
    ready: bool


@dataclass(frozen=True)
class LeaveRoom:
    pass


@dataclass(frozen=True)
class UseHint:
    round_id: str


@dataclass(frozen=True)
class SubmitAnswer:
    round_id: str
    choice_id: str


@dataclass(frozen=True)
class CollectLoot:
    wave_id: str
    drop_id: str


@dataclass(frozen=True)
class Resume:
    room_code: str
    seed: int


@dataclass(frozen=True)
class RetrySettlement:
    pass


type Command = (
    Hello
    | QueueJoin
    | QueueLeave
    | CreateRoom
    | PlayGhost
    | JoinRoom
    | SwitchTeam
    | SetReady
    | LeaveRoom
    | UseHint
    | SubmitAnswer
    | CollectLoot
    | Resume
    | RetrySettlement
)
