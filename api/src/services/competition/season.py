"""Monthly Kyiv seasons. Standings use the actual committed rating changes and never reset global Elo."""

import re
from datetime import datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BadRequest
from src.crud.competition import season as repo
from src.schemas.competition import League, Season, SeasonStanding

KYIV = ZoneInfo('Europe/Kyiv')
BOARD_SIZE = 100
LEAGUES: tuple[tuple[int, League], ...] = (
    (1450, 'grandmaster'),
    (1250, 'diamond'),
    (1100, 'gold'),
    (1000, 'silver'),
    (0, 'bronze'),
)


def league(points: int) -> League:
    return next(name for threshold, name in LEAGUES if points >= threshold)


def clock() -> datetime:
    return datetime.now(KYIV)


def interval(month: str | None, now: datetime) -> tuple[datetime, datetime]:
    if month is None:
        start = datetime(now.year, now.month, 1, tzinfo=KYIV)
    else:
        if not re.fullmatch(r'[1-9][0-9]{3}-(?:0[1-9]|1[0-2])', month):
            raise BadRequest('Оберіть місяць у форматі РРРР-ММ.')
        year, number = month.split('-')
        start = datetime(int(year), int(number), 1, tzinfo=KYIV)
        if start > now:
            raise BadRequest('Цей сезон ще не розпочався.')
    return start, (start + timedelta(days=32)).replace(day=1)


async def board(session: AsyncSession, uid: UUID | None, month: str | None) -> Season:
    now = clock()
    start, end = interval(month, now)
    rows = await repo.standings(session, start, end, uid, BOARD_SIZE)
    entries = [
        SeasonStanding(
            place=row.place,
            callsign=row.callsign,
            league=league(row.points),
            points=row.points,
            wins=row.wins,
            draws=row.draws,
            losses=row.matches - row.wins - row.draws,
            matches=row.matches,
            is_you=row.uid == uid,
        )
        for row in rows
    ]
    return Season(
        id=start.strftime('%Y-%m'),
        starts_at=start,
        ends_at=end,
        previous_id=(start - timedelta(days=1)).strftime('%Y-%m'),
        next_id=end.strftime('%Y-%m') if end <= now else None,
        board=entries[:BOARD_SIZE],
        me=next((row for row in entries if row.is_you), None),
    )
