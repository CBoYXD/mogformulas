"""Interleaved socket commands must preserve the private frame sequence for each seat."""

import asyncio
from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core import team as c
from src.core.ratings import START_RATING
from src.schemas.team_commands import (
    LeaveRoom,
    QueueJoin,
    SubmitAnswer,
)
from src.services.team.hub import Hub
from tests.integration.team.hub_client import (
    PhaseClock,
    Player,
    choice_for,
    counts,
    duel,
    open_round,
    play_match,
    play_round,
    player,
    rating_points,
    until,
)


async def test_a_broken_send_cannot_prevent_settlement_or_strand_the_other_seat(
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    send = a.ws.send_json
    stalled = asyncio.Event()
    failed = asyncio.Event()

    async def failing_transport(payload: object) -> None:
        state = payload['battle'] if isinstance(payload, dict) and payload.get('type') == 'battle' else None
        if state and state['status'] == 'settling':
            failed.set()
            raise OSError('peer reset during settlement')
        if state and state['status'] == 'finished':
            stalled.set()
            await asyncio.Event().wait()
        await send(payload)

    # Exercise both failure modes of the hub's transport port. The PostgreSQL write runs normally.
    monkeypatch.setattr(a.ws, 'send_json', failing_transport)
    monkeypatch.setattr(c, 'PUBLISH_TIMEOUT_MS', 40)
    await play_match(a, b, hub.store, code)
    await until(lambda: code not in hub.store.rooms)
    assert failed.is_set() and stalled.is_set()
    assert b.status() == 'finished' and not hub.store.presence
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, a.user_id) == START_RATING + 20
    await hub.shutdown()


async def test_replacement_always_gets_welcome_before_a_concurrent_match(
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hub = new_hub()
    a = await player(hub, sessionmaker, 'Перший')
    b = await player(hub, sessionmaker, 'Другий')
    await a.send(QueueJoin(format='duel'))
    closing, released = asyncio.Event(), asyncio.Event()
    close = a.ws.close

    async def slow_close(code: int) -> None:
        closing.set()
        await released.wait()
        await close(code)

    monkeypatch.setattr(a.ws, 'close', slow_close)
    replacement = Player(hub, a.user_id, a.token)
    opening = asyncio.create_task(replacement.hello())
    try:
        await asyncio.wait_for(closing.wait(), timeout=5)
        await b.send(QueueJoin(format='duel'))
    finally:
        released.set()
        await opening
    frames = replacement.ws.sent
    assert [event['type'] for event in frames] == ['welcome', 'queue', 'battle']
    assert frames[1]['queue']['format'] == 'duel'
    assert frames[2]['battle']['roomCode'] == b.view()['roomCode']
    assert a.ws.closed_with == 4000
    await hub.close(a.conn)
    assert hub.connections[a.user_id] is replacement.conn
    assert b.view()['seats'][0]['connected']


async def test_slow_first_socket_cannot_turn_the_other_seats_pending_frame_into_a_second_reveal(
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    if hub.store.rooms[code].match.seats[0].user_id != a.user_id:
        a, b = b, a
    a.ws.sent.clear()
    b.ws.sent.clear()
    blocked, release = asyncio.Event(), asyncio.Event()
    send = a.ws.send_json

    async def hold_first(payload: object) -> None:
        if not blocked.is_set():
            blocked.set()
            await release.wait()
        await send(payload)

    monkeypatch.setattr(a.ws, 'send_json', hold_first)
    first = asyncio.create_task(a.send(SubmitAnswer(current.id, choice_for(current, True))))
    await asyncio.wait_for(blocked.wait(), timeout=2)
    last = asyncio.create_task(b.send(SubmitAnswer(current.id, choice_for(current, False))))
    try:
        await until(lambda: current.revealed)
    finally:
        release.set()
        await asyncio.gather(first, last)

    for peer in (a, b):
        rounds = [event['battle']['round'] for event in peer.ws.sent]
        assert [r['revealed'] for r in rounds] == [False, True]
        assert rounds[0]['correctChoiceId'] is None
        assert rounds[0]['myChoiceId'] == (current.correct_choice_id if peer is a else None)
        assert rounds[1]['correctChoiceId'] == current.correct_choice_id


async def test_round_timer_transfers_ownership_before_sending_the_next_prompt(
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
    fast_clock: PhaseClock,
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_round(a, b, hub.store, code, 0, a_correct=True, b_correct=False)
    room = hub.store.rooms[code]
    previous = room.match.round
    assert previous and previous.reveal_until_ms
    a.ws.sent.clear()
    b.ws.sent.clear()
    blocked, release = asyncio.Event(), asyncio.Event()
    send = a.ws.send_json

    async def hold_prompt(payload: object) -> None:
        if not blocked.is_set():
            blocked.set()
            await release.wait()
        await send(payload)

    monkeypatch.setattr(a.ws, 'send_json', hold_prompt)
    alarm = room.tasks['phase']
    fast_clock.now = previous.reveal_until_ms
    fast_clock.changed.set()
    await asyncio.wait_for(blocked.wait(), timeout=2)
    current = room.match.round
    assert current and current.index == 1
    assert b.view()['round']['id'] == current.id
    answer = asyncio.create_task(b.send(SubmitAnswer(current.id, choice_for(current, True))))
    try:
        await until(lambda: b.user_id in current.answers)
    finally:
        release.set()
        await answer
        await asyncio.gather(alarm, return_exceptions=True)
    # A fast answer must not cancel the only delivery of the initial, unanswered prompt.
    for peer in (a, b):
        prompts = [event['battle']['round'] for event in peer.ws.sent]
        assert [p['id'] for p in prompts] == [current.id, current.id]
        assert [any(seat['answered'] for seat in p['seatAnswers']) for p in prompts] == [False, True]
    assert not alarm.cancelled()
    assert room.tasks['phase'] is not alarm
    await fast_clock.advance_to(current.deadline_ms, room.tasks['phase'])
    assert a.view()['round']['revealed'] and b.view()['round']['revealed']


@pytest.mark.parametrize('exit_kind', ['leave', 'disconnect', 'replace'])
async def test_waiting_on_final_delivery_does_not_republish_a_settled_match(
    exit_kind: str,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    hub = new_hub()
    fast, slow, code = await duel(hub, sessionmaker)
    waiting, release = asyncio.Event(), asyncio.Event()
    send = slow.ws.send_json

    async def hold_final(payload: object) -> None:
        view = payload.get('battle') if isinstance(payload, dict) else None
        if view and view['status'] == 'finished':
            waiting.set()
            await release.wait()
        await send(payload)

    monkeypatch.setattr(slow.ws, 'send_json', hold_final)
    await play_match(fast, slow, hub.store, code)
    await asyncio.wait_for(waiting.wait(), timeout=3)
    await until(lambda: fast.status() == 'finished')
    original = fast.ws
    try:
        # The first player's local action cannot depend on another browser reading a packet.
        async with asyncio.timeout(2):
            if exit_kind == 'leave':
                await fast.send(LeaveRoom())
                assert fast.battle() is None
                await fast.send(QueueJoin(format='duel'))
                assert not fast.errors()
            elif exit_kind == 'disconnect':
                await hub.close(fast.conn)
            else:
                fast.reconnect(hub)
                await fast.hello()
                assert fast.status() == 'finished'
    finally:
        release.set()
    await until(lambda: code not in hub.store.rooms)
    for socket in (original, slow.ws):
        finals = [f for f in socket.sent if f.get('battle') and f['battle']['status'] == 'finished']
        assert len(finals) == 1
    if exit_kind == 'leave':
        assert hub.store.presence[fast.user_id].kind == 'queue'
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, fast.user_id) == START_RATING + 20
