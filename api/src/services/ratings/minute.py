"""Daily contest rules and server-owned deadlines, independent of the HTTP transport."""

import math
import random
import secrets
from datetime import UTC, date, datetime, timedelta
from functools import lru_cache
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import Conflict
from src.core.ratings import MINUTE_LIMIT as LIMIT
from src.crud import minute as repo
from src.models.ratings import RankedMinute
from src.schemas.minute import Attempt, Board, Pick, Prompt, Review, Standing
from src.services.team.questions import Question, pick_questions

KYIV = ZoneInfo('Europe/Kyiv')
DURATION = timedelta(seconds=60)


def clock() -> datetime:
    return datetime.now(UTC)


def remaining_ms(row: RankedMinute, now: datetime) -> int:
    if len(row.choices) >= LIMIT:
        return 0
    return max(0, math.ceil((row.started_at + DURATION - now).total_seconds() * 1000))


async def is_active(session: AsyncSession, user_id: UUID) -> bool:
    now = clock()
    row = await repo.get_attempt(session, now.astimezone(KYIV).date(), user_id)
    return row is not None and remaining_ms(row, now) > 0


@lru_cache(maxsize=4)
def questions(day: date) -> tuple[Question, ...]:
    # All participants get the same ordered tasks, but independent permutations of choices.
    return pick_questions(day.toordinal(), LIMIT, difficulty='easy')


def order(row: RankedMinute, index: int) -> list[int]:
    return random.Random(f'{row.seed}-{index}').sample(range(4), 4)


def view(row: RankedMinute, now: datetime) -> Attempt:
    count = len(row.choices)
    left = remaining_ms(row, now)
    deck = questions(row.day)
    prompt = None
    reviews = []
    if left:
        q = deck[count]
        prompt = Prompt(text=q.stem, choices=[q.options[i] for i in order(row, count)])
    else:
        reviews = [
            Review(
                text=q.stem, given=q.options[answer], expected=q.options[q.correct], formula_id=q.formula_id
            )
            for q, answer in zip(deck, row.choices, strict=False)
        ]
    return Attempt(
        day=row.day,
        remaining_ms=left,
        score=row.score,
        answered=count,
        prompt=prompt,
        reviews=reviews,
    )


async def board(session: AsyncSession) -> Board:
    now = clock()
    day = now.astimezone(KYIV).date()
    rows = await repo.standings(session, day, now - DURATION)
    return Board(
        day=day,
        entries=[
            Standing(uid=uid, callsign=name, score=score, answered=count) for uid, name, score, count in rows
        ],
    )


async def state(session: AsyncSession, user_id: UUID) -> Attempt | None:
    now = clock()
    row = await repo.get_attempt(session, now.astimezone(KYIV).date(), user_id)
    return view(row, now) if row else None


async def start(session: AsyncSession, user_id: UUID) -> Attempt:
    now = clock()
    day = now.astimezone(KYIV).date()
    if (now + DURATION).astimezone(KYIV).date() != day:
        existing = await repo.get_attempt(session, day, user_id)
        if existing is not None:
            return view(existing, now)
        raise Conflict('За хвилину почнеться новий день. Зачекайте до опівночі за Києвом.')
    row = await repo.get_or_create_attempt(session, day, user_id, now, secrets.randbelow(2**31))
    await session.commit()
    return view(row, clock())


async def answer(session: AsyncSession, user_id: UUID, data: Pick) -> Attempt:
    row = await repo.get_attempt(session, data.day, user_id, lock=True)
    if row is None:
        raise Conflict('Спочатку почніть рейтингову хвилину.')
    now = clock()
    # Replayed, duplicate, out-of-order and late requests cannot change the score.
    if len(row.choices) == data.index and remaining_ms(row, now) > 0:
        q = questions(row.day)[data.index]
        choice = order(row, data.index)[data.choice]
        repo.append_choice(row, choice, points=int(choice == q.correct))
    await session.commit()
    return view(row, clock())
