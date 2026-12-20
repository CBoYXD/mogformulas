"""Only the owner can share a recording. Playback requires a current mutual friendship."""

from uuid import UUID

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core import team as c
from src.core.exceptions import NotFound
from src.crud.competition import recordings as repo
from src.schemas.competition import Recordings
from src.schemas.ratings import RecordedPrompt
from src.services.competition.friends import require_friend
from src.services.team.domain import BattleError, Practice, PracticePlan, Profile, ReplayStep
from src.services.team.questions import Question


async def mine(session: AsyncSession, uid: UUID) -> Recordings:
    return Recordings(recordings=await repo.list_for(session, uid, shared_only=False))


async def share(session: AsyncSession, uid: UUID, recording_id: UUID, shared: bool) -> None:
    if not await repo.set_sharing(session, uid, recording_id, shared):
        raise NotFound('Запис не знайдено.')
    await session.commit()


async def playback(session: AsyncSession, uid: UUID, recording_id: UUID) -> PracticePlan:
    unavailable = BattleError('recording_unavailable', 'Цей запис недоступний.')
    recording = await repo.shared(session, recording_id)
    if recording is None or recording.user_id == uid:
        raise unavailable
    try:
        friend = await require_friend(session, uid, recording.user_id)
    except NotFound:
        raise unavailable from None
    details, attempts = await repo.tape(session, recording)
    if not details.prompts or len(details.prompts) != len(attempts):
        raise unavailable
    try:
        prompts = [RecordedPrompt.model_validate(item) for item in details.prompts]
    except ValidationError:
        raise unavailable from None
    duration_ms = details.seconds * 1000
    for i, (prompt, row) in enumerate(zip(prompts, attempts, strict=True)):
        if (
            row.ordinal != i
            or len(set(prompt.options)) != 4
            or row.correct != (row.choice == prompt.correct)
            or not 0 <= row.elapsed_ms <= duration_ms
            or (row.choice is None) != (row.elapsed_ms == duration_ms)
        ):
            raise unavailable
    questions = tuple(
        Question(
            id=f'replay-{i}',
            stem=prompt.stem,
            options=prompt.options,
            correct=prompt.correct,
            topic=prompt.topic,
            formula_id=prompt.formula_id,
        )
        for i, prompt in enumerate(prompts)
    )
    steps = tuple(ReplayStep(row.elapsed_ms, row.choice) for row in attempts)
    # Never allocate presence to the recorded user or transmit frames to their live socket.
    return PracticePlan(
        practice=Practice(kind='ghost', seconds=details.seconds, replay=steps),
        questions=questions,
        topic=details.topic,
        difficulty=next(
            (name for name, duration in c.ROUND_MS_BY_DIFFICULTY.items() if duration == duration_ms),
            c.DEFAULT_DIFFICULTY,
        ),
        ghost=Profile.for_player(f'ghost:{recording.id}', friend.callsign, friend.rating),
    )
