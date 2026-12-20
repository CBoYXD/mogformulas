"""Pair history, per-topic comparisons, and participant-only match review history."""

from typing import Literal, NamedTuple
from uuid import UUID

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from src.models.competition import DuelAnswer, DuelDetails
from src.models.ratings import TeamMatch, TeamMatchParticipant
from src.schemas.competition import DuelHistoryDetail, DuelHistoryItem, DuelHistoryRound, Encounter


class AccuracyRow(NamedTuple):
    uid: UUID
    key: str
    answered: int
    correct: int


def _outcome(my_score: int, their_score: int) -> Literal['win', 'loss', 'draw']:
    if my_score > their_score:
        return 'win'
    if my_score < their_score:
        return 'loss'
    return 'draw'


async def encounters(session: AsyncSession, uid: UUID, friend: UUID) -> list[Encounter]:
    mine = aliased(TeamMatchParticipant)
    theirs = aliased(TeamMatchParticipant)
    query = (
        select(
            TeamMatch.created_at.label('played_at'),
            func.coalesce(DuelDetails.practice, DuelDetails.mode, TeamMatch.world).label('mode'),
            TeamMatch.format,
            DuelDetails.topic,
            mine.score.label('my_score'),
            theirs.score.label('their_score'),
            mine.rating_delta.label('delta'),
        )
        .select_from(TeamMatch)
        .join(mine, and_(mine.match_id == TeamMatch.id, mine.user_id == uid))
        .join(theirs, and_(theirs.match_id == TeamMatch.id, theirs.user_id == friend))
        .outerjoin(DuelDetails, DuelDetails.match_id == TeamMatch.id)
        .where(
            TeamMatch.player_count == 2,
            TeamMatch.format.is_not(None),
            mine.score.is_not(None),
            theirs.score.is_not(None),
            mine.rating_delta.is_not(None),
        )
        .order_by(TeamMatch.created_at.desc(), TeamMatch.id.desc())
    )
    return [Encounter.model_validate(row) for row in (await session.execute(query)).mappings()]


async def list_history(session: AsyncSession, uid: UUID, limit: int = 30) -> list[DuelHistoryItem]:
    mine = aliased(TeamMatchParticipant)
    theirs = aliased(TeamMatchParticipant)
    counts = (
        select(
            DuelAnswer.match_id,
            func.count().label('answered'),
            func.count().filter(DuelAnswer.correct.is_(False)).label('mistakes'),
        )
        .where(DuelAnswer.user_id == uid)
        .group_by(DuelAnswer.match_id)
        .subquery()
    )
    query = (
        select(
            TeamMatch.id,
            TeamMatch.created_at.label('played_at'),
            TeamMatch.format,
            DuelDetails.topic,
            DuelDetails.practice,
            DuelDetails.prompts,
            theirs.callsign.label('opponent_name'),
            theirs.rating_after.label('opponent_rating'),
            mine.score.label('my_score'),
            theirs.score.label('their_score'),
            mine.rating_delta.label('delta'),
            counts.c.answered,
            counts.c.mistakes,
        )
        .select_from(TeamMatch)
        .join(mine, and_(mine.match_id == TeamMatch.id, mine.user_id == uid))
        .join(theirs, and_(theirs.match_id == TeamMatch.id, theirs.user_id != uid))
        .outerjoin(DuelDetails, DuelDetails.match_id == TeamMatch.id)
        .outerjoin(counts, counts.c.match_id == TeamMatch.id)
        .where(
            TeamMatch.player_count == 2,
            TeamMatch.format.is_not(None),
            mine.score.is_not(None),
            theirs.score.is_not(None),
        )
        .order_by(TeamMatch.created_at.desc(), TeamMatch.id.desc())
        .limit(limit)
    )
    items: list[DuelHistoryItem] = []
    for row in (await session.execute(query)).mappings():
        my_score = int(row['my_score'])
        their_score = int(row['their_score'])
        items.append(
            DuelHistoryItem(
                id=row['id'],
                played_at=row['played_at'],
                format=str(row['format']),
                topic=row['topic'],
                opponent_name=row['opponent_name'] or 'Суперник',
                opponent_rating=row['opponent_rating'],
                my_score=my_score,
                their_score=their_score,
                delta=None if row['practice'] is not None else row['delta'],
                outcome=_outcome(my_score, their_score),
                answered=int(row['answered'] or 0),
                mistakes=int(row['mistakes'] or 0),
                has_detail=bool(row['prompts']),
            )
        )
    return items


async def match_detail(session: AsyncSession, uid: UUID, match_id: UUID) -> DuelHistoryDetail | None:
    mine = aliased(TeamMatchParticipant)
    theirs = aliased(TeamMatchParticipant)
    header_query = (
        select(
            TeamMatch.id,
            TeamMatch.created_at.label('played_at'),
            TeamMatch.format,
            DuelDetails.topic,
            DuelDetails.practice,
            DuelDetails.prompts,
            theirs.user_id.label('opponent_id'),
            theirs.callsign.label('opponent_name'),
            mine.score.label('my_score'),
            theirs.score.label('their_score'),
            mine.rating_delta.label('delta'),
        )
        .select_from(TeamMatch)
        .join(mine, and_(mine.match_id == TeamMatch.id, mine.user_id == uid))
        .join(theirs, and_(theirs.match_id == TeamMatch.id, theirs.user_id != uid))
        .outerjoin(DuelDetails, DuelDetails.match_id == TeamMatch.id)
        .where(TeamMatch.id == match_id)
    )
    row = (await session.execute(header_query)).mappings().first()
    if row is None:
        return None
    prompts = row['prompts'] or []
    answers = (
        (
            await session.execute(
                select(DuelAnswer).where(DuelAnswer.match_id == match_id).order_by(DuelAnswer.ordinal.asc())
            )
        )
        .scalars()
        .all()
    )
    my_answers = {a.ordinal: a for a in answers if a.user_id == uid}
    their_answers = {a.ordinal: a for a in answers if a.user_id == row['opponent_id']}

    rounds: list[DuelHistoryRound] = []
    for idx, prompt in enumerate(prompts):
        options: list[str] = list(prompt.get('options', []))
        correct_idx = int(prompt.get('correct', 0))
        expected = options[correct_idx] if 0 <= correct_idx < len(options) else ''
        ma = my_answers.get(idx)
        ta = their_answers.get(idx)
        my_choice = (
            options[ma.choice]
            if ma is not None and ma.choice is not None and 0 <= ma.choice < len(options)
            else None
        )
        their_choice = (
            options[ta.choice]
            if ta is not None and ta.choice is not None and 0 <= ta.choice < len(options)
            else None
        )
        rounds.append(
            DuelHistoryRound(
                index=idx,
                stem=str(prompt.get('stem', '')),
                expected=expected,
                formula_id=prompt.get('formula_id'),
                my_choice=my_choice,
                my_correct=bool(ma.correct) if ma is not None else False,
                my_elapsed_ms=ma.elapsed_ms if ma is not None else None,
                their_choice=their_choice,
                their_correct=bool(ta.correct) if ta is not None else None,
                their_elapsed_ms=ta.elapsed_ms if ta is not None else None,
            )
        )
    my_score = int(row['my_score'] or 0)
    their_score = int(row['their_score'] or 0)
    return DuelHistoryDetail(
        id=row['id'],
        played_at=row['played_at'],
        format=str(row['format'] or 'duel'),
        topic=row['topic'],
        opponent_name=row['opponent_name'] or 'Суперник',
        my_score=my_score,
        their_score=their_score,
        delta=None if row['practice'] is not None else row['delta'],
        outcome=_outcome(my_score, their_score),
        rounds=rounds,
    )


async def by_topic(session: AsyncSession, uid: UUID, friend: UUID) -> list[AccuracyRow]:
    query = (
        select(DuelAnswer.user_id, DuelAnswer.topic, func.count(), func.count().filter(DuelAnswer.correct))
        .where(DuelAnswer.user_id.in_((uid, friend)))
        .group_by(DuelAnswer.user_id, DuelAnswer.topic)
    )
    return [AccuracyRow(*row) for row in await session.execute(query)]


async def recent_by_formula(session: AsyncSession, uid: UUID, friend: UUID, limit: int) -> list[AccuracyRow]:
    recent = (
        select(
            DuelAnswer.user_id,
            DuelAnswer.formula_id,
            DuelAnswer.correct,
            func.row_number()
            .over(
                partition_by=(DuelAnswer.user_id, DuelAnswer.formula_id),
                order_by=(DuelAnswer.match_id.desc(), DuelAnswer.ordinal.desc()),
            )
            .label('position'),
        )
        .where(DuelAnswer.user_id.in_((uid, friend)), DuelAnswer.formula_id.is_not(None))
        .subquery()
    )
    query = (
        select(recent.c.user_id, recent.c.formula_id, func.count(), func.count().filter(recent.c.correct))
        .where(recent.c.position <= limit)
        .group_by(recent.c.user_id, recent.c.formula_id)
    )
    return [AccuracyRow(*row) for row in await session.execute(query)]
