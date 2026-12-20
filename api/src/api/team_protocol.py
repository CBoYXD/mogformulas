"""Client → server battle messages: strict parsing into typed commands. Pure, no I/O.

Every field is checked for type and size here. Anything malformed becomes a `ProtocolError` with a stable code
and never reaches the rules. Only the signed-in session establishes identity.
"""

import json
from uuid import UUID

from pydantic import TypeAdapter, ValidationError

from src.core import team as c
from src.schemas.team import RoomSettings
from src.schemas.team_commands import (
    CollectLoot,
    Command,
    CreateRoom,
    Hello,
    JoinRoom,
    LeaveRoom,
    PlayGhost,
    QueueJoin,
    QueueLeave,
    Resume,
    RetrySettlement,
    SetReady,
    SubmitAnswer,
    SwitchTeam,
    UseHint,
)
from src.services.team import options
from src.services.team.domain import BattleError


class ProtocolError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _bad_request() -> ProtocolError:
    return ProtocolError('bad_request', 'Некоректне повідомлення.')


ROOM_CODE_MAX_LENGTH = 12
ID_MAX_LENGTH = 64
_SETTINGS = TypeAdapter(RoomSettings)


def _text(data: dict[str, object], key: str, max_length: int) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not 1 <= len(value) <= max_length:
        raise _bad_request()
    return value


def _room_code(data: dict[str, object]) -> str:
    code = _text(data, 'roomCode', ROOM_CODE_MAX_LENGTH).strip().upper()
    if not code.isalnum():
        raise _bad_request()
    return code


def _default(data: dict[str, object], key: str, default: str) -> object:
    value = data.get(key)
    return default if value is None else value


def _seed(data: dict[str, object]) -> int:
    value = data.get('seed')
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= c.MAX_SEED:
        raise _bad_request()
    return value


def _practice(data: dict[str, object]) -> CreateRoom:
    if (
        options.match_format(data.get('format')) != c.FORMAT_DUEL
        or data.get('mode', 'classic') != 'classic'
        or data.get('topic', 'formulas') != 'formulas'
        or options.difficulty(_default(data, 'difficulty', c.DEFAULT_DIFFICULTY)) != c.DEFAULT_DIFFICULTY
    ):
        raise ProtocolError('bad_settings', 'Для тренування оберіть звичайну дуель за формулами.')
    try:
        settings = _SETTINGS.validate_python(data['settings'])
    except ValidationError:
        raise ProtocolError('bad_settings', 'Перевірте формули, кількість раундів і тривалість.') from None
    return CreateRoom(format=c.FORMAT_DUEL, mode='classic', topic='formulas', settings=settings)


def parse_client_message(raw: str) -> Command:
    if len(raw.encode()) > c.MAX_CLIENT_MESSAGE_BYTES:
        raise ProtocolError('message_too_large', 'Повідомлення завелике.')
    try:
        data = json.loads(raw)
    except ValueError:
        raise _bad_request() from None
    if not isinstance(data, dict):
        raise _bad_request()

    try:
        return _command(data)
    except BattleError as error:
        raise ProtocolError(error.code, error.message) from None


def _command(data: dict[str, object]) -> Command:
    kind = data.get('type')
    if not isinstance(kind, str):
        raise _bad_request()
    match kind:
        case 'hello':
            if 'expectedUid' not in data:
                return Hello()
            expected = data['expectedUid']
            if not isinstance(expected, str) or len(expected) != 36:
                raise _bad_request()
            try:
                return Hello(str(UUID(expected)))
            except ValueError:
                raise _bad_request() from None
        case 'queue_join' | 'create_room':
            if 'settings' in data:
                if kind == 'queue_join':
                    raise _bad_request()
                return _practice(data)
            command = QueueJoin if kind == 'queue_join' else CreateRoom
            return command(
                format=options.match_format(data.get('format')),
                mode=options.mode(_default(data, 'mode', c.DEFAULT_MODE)),
                topic=options.topic(_default(data, 'topic', c.DEFAULT_TOPIC)),
                difficulty=options.difficulty(_default(data, 'difficulty', c.DEFAULT_DIFFICULTY)),
            )
        case 'queue_leave':
            return QueueLeave()
        case 'play_ghost':
            if data.keys() != {'type', 'recordingId'}:
                raise _bad_request()
            try:
                return PlayGhost(recording_id=UUID(_text(data, 'recordingId', 36)))
            except ValueError:
                raise _bad_request() from None
        case 'join_room':
            return JoinRoom(code=_room_code(data))
        case 'switch_team':
            return SwitchTeam(team_id=_text(data, 'team', 16))
        case 'set_ready':
            ready = data.get('ready')
            if not isinstance(ready, bool):
                raise _bad_request()
            return SetReady(ready=ready)
        case 'leave_room':
            return LeaveRoom()
        case 'use_hint':
            return UseHint(round_id=_text(data, 'roundId', ID_MAX_LENGTH))
        case 'submit_answer':
            return SubmitAnswer(
                round_id=_text(data, 'roundId', ID_MAX_LENGTH),
                choice_id=_text(data, 'choiceId', ID_MAX_LENGTH),
            )
        case 'collect_loot':
            if data.keys() != {'type', 'waveId', 'dropId'}:
                raise _bad_request()
            return CollectLoot(
                wave_id=_text(data, 'waveId', ID_MAX_LENGTH),
                drop_id=_text(data, 'dropId', ID_MAX_LENGTH),
            )
        case 'resume':
            return Resume(room_code=_room_code(data), seed=_seed(data))
        case 'retry_settlement':
            return RetrySettlement()
        case _:
            raise ProtocolError('unknown_type', 'Невідомий тип повідомлення.')
