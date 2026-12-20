"""One commit covers Elo, question outcomes and ownership of recordings, even after a retry."""

import asyncio
from dataclasses import replace
from uuid import uuid7

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.models.competition import DuelAnswer, DuelDetails, DuelRecording
from src.models.ratings import OnlineRating, TeamMatch, TeamMatchParticipant
from src.models.users import User
from src.services.ratings.service import record_ranked_match
from src.services.team import service, settlement
from src.services.team.domain import Profile, Status
from src.services.team.store import Store


async def test_rejected_archive_rolls_back_the_rating_and_racing_retries_create_one_recording_per_seat(
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    alice, bob = (
        User(id=uuid7(), username=name, callsign=name.title(), password_hash='unused')
        for name in ('alice', 'bob')
    )
    async with sessionmaker() as db, db.begin():
        db.add_all([alice, bob])
    store = Store()
    now = 1000
    a, b = (Profile.for_player(str(user.id), user.callsign, 1000) for user in (alice, bob))
    match = service.create_room(store, a, 'duel', now, mode='classic', topic='geometry')
    service.join_room(store, b, match.room_code, now)
    service.set_ready(store, a.user_id, True, now)
    service.set_ready(store, b.user_id, True, now)
    while match.status is Status.PLAYING:
        current = match.round
        wrong = next(key for key, _ in current.choices if key != current.correct_choice_id)
        service.answer(store, a.user_id, current.id, current.correct_choice_id, now + 400)
        service.answer(store, b.user_id, current.id, wrong, now + 600)
        now = current.reveal_until_ms
        service.on_phase_timer(store, match.room_code, match.phase_seq, now)
    battle = settlement.ranked_battle(match)
    malformed = replace(battle, metadata=replace(battle.metadata, seconds=0))
    with pytest.raises(IntegrityError):
        await record_ranked_match(sessionmaker, malformed)
    async with sessionmaker() as db:
        for model in (TeamMatch, TeamMatchParticipant, OnlineRating, DuelDetails, DuelAnswer, DuelRecording):
            assert not await db.scalar(select(func.count()).select_from(model))

    attempts = await asyncio.gather(*(record_ranked_match(sessionmaker, battle) for _ in range(3)))
    assert sum(item.created for item in attempts) == 1
    assert all(item.seats == attempts[0].seats for item in attempts)

    # Simulate a later room accidentally receiving the same code and seed as a different roster.
    outsider = User(id=uuid7(), username='charlie', callsign='Charlie', password_hash='unused')
    async with sessionmaker() as db, db.begin():
        db.add(outsider)
    different = replace(battle.seats[1], user_id=outsider.id, callsign=outsider.callsign)
    with pytest.raises(ValueError, match='different match'):
        await record_ranked_match(sessionmaker, replace(battle, seats=(battle.seats[0], different)))

    async with sessionmaker() as db:
        assert await db.scalar(select(func.count()).select_from(TeamMatch)) == 1
        assert await db.scalar(select(func.count()).select_from(TeamMatchParticipant)) == 2
        assert await db.scalar(select(func.count()).select_from(DuelAnswer)) == 16
        assert sorted(await db.scalars(select(OnlineRating.matches_played))) == [1, 1]
        recordings = list(await db.scalars(select(DuelRecording)))
        assert {rec.user_id for rec in recordings} == {alice.id, bob.id}
        assert len(recordings) == 2 and not any(rec.shared for rec in recordings)
        prompts = (await db.scalars(select(DuelDetails.prompts))).one()
        assert len(prompts) == 8
        for response in await db.scalars(select(DuelAnswer)):
            prompt = prompts[response.ordinal]
            assert response.topic == 'geometry'
            assert (response.choice == prompt['correct']) == (response.user_id == alice.id)
            assert response.correct == (response.user_id == alice.id)
