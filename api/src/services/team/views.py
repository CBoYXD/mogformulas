"""Battle wire models (camelCase, mirrored in frontend/src/types/battle.ts).

The view builders are the only place a live message is assembled, so they are the privacy boundary: a viewer
gets public seat info (callsign, tier, readiness, score), the current round's prompt and opaque choice IDs,
and only their own chosen answer. The answer key and other players' account IDs never appear. Players are
identified by seat index; `isYou` marks the viewer's own seat.
"""

from src.core import team as c
from src.schemas.ratings import SettledBattle
from src.schemas.team import (
    BattleView,
    ChoiceView,
    LootDropView,
    LootWaveView,
    PracticeView,
    QueueView,
    ResultSeatView,
    ResultView,
    ReviewView,
    RoundView,
    SeatAnswerView,
    SeatView,
    TeamView,
    TreasureView,
)
from src.services.ratings.elo import effective_elo_multiplier
from src.services.team.domain import Match, Round, Seat, Status, tier_for


def _team_views(seats: list[Seat], score_of: dict[str, int]) -> list[TeamView]:
    presets = {team_id: (name, color, bg) for team_id, name, color, bg in c.TEAM_PRESETS}
    return [
        TeamView(
            id=team_id,
            name=presets[team_id][0],
            color_hex=presets[team_id][1],
            bg_class=presets[team_id][2],
            score=score_of.get(team_id, 0),
            seat_count=sum(1 for seat in seats if seat.team_id == team_id),
        )
        for team_id in c.TEAM_IDS
    ]


def _round_view(current: Round, match: Match, now: int, viewer_id: str | None) -> RoundView:
    seat_answers: list[SeatAnswerView] = []
    for index, seat in enumerate(match.seats):
        answer = current.answers.get(seat.user_id)
        if answer is None:
            seat_answers.append(SeatAnswerView(seat_index=index, answered=False))
        elif current.revealed:
            seat_answers.append(
                SeatAnswerView(seat_index=index, answered=True, correct=answer.correct, points=answer.points)
            )
        else:
            seat_answers.append(SeatAnswerView(seat_index=index, answered=True))
    mine = current.answers.get(viewer_id) if viewer_id is not None else None
    deadline = current.deadline_ms
    total = len(match.questions)
    if match.treasure and viewer_id is not None:
        deadline = current.reveal_until_ms or deadline
        total += current.index + 1 - match.treasure.players[viewer_id].next_fresh
    return RoundView(
        index=current.index,
        total=total,
        id=current.id,
        stem=current.question.stem,
        choices=[ChoiceView(id=choice_id, label=label) for choice_id, label in current.choices],
        deadline_in_ms=max(0, deadline - now),
        revealed=current.revealed,
        correct_choice_id=current.correct_choice_id if current.revealed else None,
        my_choice_id=mine.choice_id if mine is not None else None,
        excluded_choice_id=current.hints.get(viewer_id) if viewer_id is not None else None,
        seat_answers=seat_answers,
    )


def _private_play(match: Match, viewer_id: str | None, now: int) -> tuple[Round | None, TreasureView | None]:
    game = match.treasure
    if game is None:
        return match.round, None
    if viewer_id is None or viewer_id not in game.players:
        return None, None
    player = game.players[viewer_id]
    remaining = max(0, game.deadline_ms - now) if match.status is Status.PLAYING else 0
    current = player.round if remaining else None
    wave = None
    if player.wave and remaining:
        active = player.wave
        elapsed = max(0, now - active.started_ms)
        wave = LootWaveView(
            id=active.id,
            elapsed_ms=elapsed,
            drops=[
                LootDropView(
                    id=item.id,
                    kind=item.kind,
                    start_ms=item.start_ms,
                    duration_ms=item.duration_ms,
                    lane=item.lane,
                )
                for item in active.drops
            ],
            taken=[item.id for item in active.drops if item.id in active.taken],
            boost_left_ms=max(0, min(active.boost_until_ms - now, c.TREASURE_WAVE_MS - elapsed, remaining)),
        )
    return current, TreasureView(
        deadline_in_ms=remaining,
        progress=player.progress,
        correct=player.correct,
        answered=player.answered,
        waves=player.waves,
        retry=current is not None and player.retry,
        done=player.done or not remaining,
        wave=wave,
    )


def battle_view(match: Match, viewer_id: str | None, now: int) -> BattleView:
    seats = [
        SeatView(
            seat_index=index,
            callsign=seat.callsign,
            team_id=seat.team_id,
            tier_key=seat.tier_key,
            tier_name=seat.tier_name,
            rating_points=seat.rating_points,
            ready=seat.ready,
            connected=seat.connected,
            is_host=seat.user_id == match.host_id,
            is_you=seat.user_id == viewer_id,
            score=seat.score,
        )
        for index, seat in enumerate(match.seats)
    ]
    seat_index = {seat.user_id: index for index, seat in enumerate(match.seats)}
    current, treasure = _private_play(match, viewer_id, now)
    result = None
    if match.result is not None:
        result = ResultView(
            winner_team_id=match.result.winner_team_id,
            seats=[
                ResultSeatView(
                    seat_index=seat_index[seat.user_id],
                    team_id=seat.team_id,
                    score=seat.score,
                    rating_delta=seat.rating_delta,
                    rating_after=seat.rating_after,
                )
                for seat in match.result.seats
            ],
        )
    return BattleView(
        settings=PracticeView(
            kind=match.practice.kind,
            rounds=len(match.questions),
            seconds=match.practice.seconds,
            formula_ids=list(match.practice.formula_ids),
        )
        if match.practice
        else None,
        room_code=match.room_code,
        seed=match.seed,
        format=match.format,
        mode=match.mode,
        topic=match.topic,
        difficulty=match.difficulty,
        elo_multiplier=0.0 if match.practice else effective_elo_multiplier(match.topic, match.difficulty),
        origin=match.origin.value,
        status=match.status.value,
        cancel_reason=match.cancel_reason,
        seats=seats,
        teams=_team_views(match.seats, {team_id: match.team_score(team_id) for team_id in c.TEAM_IDS}),
        round=_round_view(current, match, now, viewer_id) if current is not None else None,
        treasure=treasure,
        result=result,
        reviews=[
            ReviewView(
                stem=q.stem,
                given=q.given,
                expected=q.expected,
                formula_id=q.formula_id,
                elapsed_ms=q.elapsed_ms,
            )
            for q in match.reviews.get(viewer_id, [])
        ]
        if match.status.value == 'finished' and viewer_id is not None
        else [],
        deadline_in_ms=max(0, match.deadline_ms - now) if match.deadline_ms is not None else None,
        settle_retryable=match.status.value == 'failed',
        you_seat_index=seat_index.get(viewer_id) if viewer_id is not None else None,
        server_now=now,
    )


def stored_battle_view(
    settled: SettledBattle, room_code: str, seed: int, format: str | None, viewer_id: str, now: int
) -> BattleView:
    """A finished battle rebuilt from Postgres once the in-memory room is gone (reconnect after a restart)."""
    seats = []
    for index, seat in enumerate(settled.seats):
        tier_key, tier_name = tier_for(seat.rating_after)
        seats.append(
            SeatView(
                seat_index=index,
                callsign=seat.callsign,
                team_id=seat.team_id,
                tier_key=tier_key,
                tier_name=tier_name,
                rating_points=seat.rating_after,
                ready=True,
                connected=True,
                is_host=False,
                is_you=str(seat.user_id) == viewer_id,
                score=seat.score,
            )
        )
    seat_index = {str(seat.user_id): index for index, seat in enumerate(settled.seats)}
    team_scores = {team_id: 0 for team_id in c.TEAM_IDS}
    for seat in settled.seats:
        team_scores[seat.team_id] = team_scores.get(seat.team_id, 0) + seat.score
    return BattleView(
        room_code=room_code,
        seed=seed,
        format=format,
        mode=settled.metadata.mode if settled.metadata else settled.mode,
        topic=settled.metadata.topic if settled.metadata else None,
        settings=PracticeView(
            kind=settled.metadata.practice,
            rounds=len(settled.metadata.formula_ids),
            seconds=settled.metadata.seconds,
            formula_ids=list(settled.metadata.formula_ids),
        )
        if settled.metadata and settled.metadata.practice
        else None,
        elo_multiplier=0.0 if settled.metadata and settled.metadata.practice else 1.0,
        origin=None,
        status='finished',
        seats=seats,
        teams=[
            TeamView(
                id=team_id,
                name=name,
                color_hex=color,
                bg_class=bg,
                score=team_scores.get(team_id, 0),
                seat_count=sum(1 for seat in settled.seats if seat.team_id == team_id),
            )
            for team_id, name, color, bg in c.TEAM_PRESETS
        ],
        result=ResultView(
            winner_team_id=settled.winner_team_id,
            seats=[
                ResultSeatView(
                    seat_index=seat_index[str(seat.user_id)],
                    team_id=seat.team_id,
                    score=seat.score,
                    rating_delta=seat.rating_delta,
                    rating_after=seat.rating_after,
                )
                for seat in settled.seats
            ],
        ),
        you_seat_index=seat_index.get(viewer_id),
        server_now=now,
    )


def lost_battle_view(room_code: str, seed: int, now: int) -> BattleView:
    """Reconnect to a match that is gone and was never committed: unrated, the client must leave the match."""
    return BattleView(
        room_code=room_code, seed=seed, status='cancelled', cancel_reason='lost', server_now=now
    )


def queue_view(format: str, mode: str, topic: str, difficulty: str, expires_at: int, now: int) -> QueueView:
    return QueueView(
        format=format,
        mode=mode,
        topic=topic,
        difficulty=difficulty,
        elo_multiplier=effective_elo_multiplier(topic, difficulty),
        expires_in_ms=max(0, expires_at - now),
        server_now=now,
    )
