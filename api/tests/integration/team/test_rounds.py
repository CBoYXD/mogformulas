"""Server-owned answers and release of scores and secrets."""

import asyncio
import json
from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.core.ratings import START_RATING
from src.schemas.team_commands import (
    LeaveRoom,
    SetReady,
    SubmitAnswer,
)
from src.services.team import timers
from src.services.team.hub import Hub
from tests.integration.team.hub_client import (
    PhaseClock,
    choice_for,
    counts,
    duel,
    open_round,
    play_match,
    player,
    rating_points,
    until,
)


async def test_stranger_duel_plays_all_rounds_and_settles_once(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    a_seat, b_seat = a.view()['youSeatIndex'], b.view()['youSeatIndex']
    assert sorted((a_seat, b_seat)) == [0, 1]
    assert a.view()['seats'][a_seat]['isYou'] is True
    assert a.view()['seats'][b_seat]['isYou'] is False
    assert a.user_id not in json.dumps(b.ws.sent) and b.user_id not in json.dumps(a.ws.sent)

    await play_match(a, b, hub.store, code)
    await until(lambda: code not in hub.store.rooms)

    final = a.view()
    assert final['status'] == 'finished'
    assert final['result']['winnerTeamId'] == final['seats'][a_seat]['teamId']
    deltas = {seat['seatIndex']: seat['ratingDelta'] for seat in final['result']['seats']}
    assert deltas == {a_seat: 20, b_seat: -20}
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, a.user_id) == START_RATING + 20
    assert await rating_points(sessionmaker, b.user_id) == START_RATING - 20
    assert hub.store.presence == {}

    # The seats were released at finish; leaving the finished match must still clear the client's view.
    await a.send(LeaveRoom())
    assert a.battle() is None
    assert a.errors() == []


async def test_round_views_hide_the_correct_choice_until_reveal(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    assert a.view()['round']['correctChoiceId'] is None
    assert b.view()['round']['correctChoiceId'] is None

    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    open_view = a.view()['round']
    assert open_view['revealed'] is False and open_view['correctChoiceId'] is None
    assert open_view['myChoiceId'] == current.correct_choice_id
    b_round = b.view()['round']
    assert b_round['seatAnswers'][a.view()['youSeatIndex']]['answered'] is True
    assert b_round['myChoiceId'] is None

    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    revealed = a.view()
    assert revealed['round']['revealed'] is True
    assert revealed['round']['correctChoiceId'] == current.correct_choice_id
    assert revealed['seats'][revealed['youSeatIndex']]['score'] >= c.BASE_POINTS


async def test_invalid_stale_and_foreign_actions_are_rejected(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, _, code = await duel(hub, sessionmaker)
    outsider = await player(hub, sessionmaker, 'Сторонній')
    current = await open_round(hub.store, code, 0)

    await a.send(SubmitAnswer(round_id='not-this-round', choice_id=current.correct_choice_id))
    await a.send(SubmitAnswer(round_id=current.id, choice_id='not-a-choice'))
    await a.send(SetReady(ready=False))
    await outsider.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))

    assert a.errors() == ['stale_round', 'bad_choice', 'not_waiting']
    assert outsider.errors() == ['not_in_room']
    assert current.answers == {}


async def test_duplicate_answers_from_one_seat_count_once(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    command = SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id)
    await asyncio.gather(a.send(command), a.send(command), a.send(command))
    assert a.errors().count('already_answered') == 2
    points = current.answers[a.user_id].points
    assert points >= c.BASE_POINTS
    a_seat = a.view()['youSeatIndex']
    assert a.view()['seats'][a_seat]['score'] == 0  # counted at reveal, not when the answer lands
    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    assert a.view()['seats'][a_seat]['score'] == points


async def test_live_scores_stay_at_the_previous_total_until_the_round_reveals(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    """Each seat's wire view: live scores exclude an open round's points until it reveals."""
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    # Database or scheduler work may take longer than the old real-time test deadline.
    monkeypatch.setattr(timers, 'time', lambda: (fast_clock.now + 21_000) / 1000)
    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    for viewer in (a, b):
        open_view = viewer.view()
        assert [seat['score'] for seat in open_view['seats']] == [0, 0]
        assert [team['score'] for team in open_view['teams']] == [0, 0]

    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    a_seat = a.view()['youSeatIndex']
    for viewer in (a, b):
        revealed = viewer.view()
        assert revealed['round']['revealed'] is True
        assert revealed['seats'][a_seat]['score'] == current.answers[a.user_id].points > 0
        a_team = revealed['seats'][a_seat]['teamId']
        team = next(team for team in revealed['teams'] if team['id'] == a_team)
        assert team['score'] == revealed['seats'][a_seat]['score']


async def test_voluntary_leave_during_play_cancels_unrated_and_clears_the_leaver(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await a.send(LeaveRoom())
    assert b.view()['status'] == 'cancelled'
    assert b.view()['cancelReason'] == 'player_left'
    # The leaver's last frames end on the empty view, after any closing broadcast.
    assert a.ws.sent[-2:] == [{'type': 'battle', 'battle': None}, {'type': 'queue', 'queue': None}]
    assert code not in hub.store.rooms and hub.store.presence == {}
    assert await counts(sessionmaker) == (0, 0)
