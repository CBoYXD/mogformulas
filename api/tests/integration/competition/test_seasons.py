"""Season boundaries and placement of a signed-in player outside the public top 100."""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid7

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.ratings import TeamMatch, TeamMatchParticipant
from src.models.users import User
from src.services.competition import season
from tests.helpers import register


async def _past_matches(session: AsyncSession, me: UUID) -> None:
    """Seed pre-migration rating history with real foreign keys and both seat outcomes."""
    players = [
        User(id=uuid7(), username=f'peer{i}', password_hash='unused', callsign=f'Учень {i}')
        for i in range(101)
    ]
    session.add_all(players)
    await session.flush()
    start = datetime(2026, 2, 28, 22, tzinfo=UTC)
    end = datetime(2026, 3, 31, 21, tzinfo=UTC)
    games = [(peer, start + timedelta(hours=i), -1) for i, peer in enumerate(players)]
    games.extend(
        [
            (players[0], start - timedelta(microseconds=1), 16),
            (players[1], end - timedelta(microseconds=1), 0),
            (players[2], end, 31),
        ]
    )
    seats = []
    for i, (opponent, when, change) in enumerate(games):
        key = uuid7()
        winner = 'draw' if change == 0 else 'alpha' if change > 0 else 'omega'
        session.add(
            TeamMatch(
                id=key,
                room_code='SEASON',
                format='duel',
                seed=i,
                team_count=2,
                player_count=2,
                top_team_score=100,
                winner_team_id=winner,
                winner_team_name=winner,
                created_at=when,
            )
        )
        for uid, team, delta in ((me, 'alpha', change), (opponent.id, 'omega', -change)):
            seats.append(
                TeamMatchParticipant(
                    match_id=key,
                    user_id=uid,
                    team_id=team,
                    score=100 if team == winner or winner == 'draw' else 0,
                    rating_delta=delta,
                    rating_after=1000 + delta,
                )
            )
    await session.flush()
    session.add_all(seats)


async def test_boundaries_and_personal_place_outside_the_public_board(
    client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    account = await register(client, 'ranked', 'Учасник')
    async with sessionmaker() as session, session.begin():
        await _past_matches(session, UUID(str(account['uid'])))
    monkeypatch.setattr(season, 'clock', lambda: datetime(2026, 4, 4, tzinfo=season.KYIV))
    march = (await client.get('/api/competition/season?month=2026-03')).json()
    assert march['previousId'] == '2026-02' and march['nextId'] == '2026-04'
    assert len(march['board']) == 100 and not any(row['isYou'] for row in march['board'])
    assert march['me'] == {
        'callsign': 'Учасник',
        'points': 899,
        'league': 'bronze',
        'place': 102,
        'wins': 0,
        'draws': 1,
        'losses': 101,
        'matches': 102,
        'isYou': True,
    }
    february = (await client.get('/api/competition/season?month=2026-02')).json()
    april = (await client.get('/api/competition/season')).json()
    assert february['me']['points'] == 1016 and february['me']['matches'] == 1
    assert april['me']['points'] == 1031 and april['nextId'] is None
    assert (await client.get('/api/auth/me')).json()['online']['ratingPoints'] == 1000
