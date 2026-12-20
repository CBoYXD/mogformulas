"""Round lifecycle. Review data and scores are derived from the server's choice IDs and deadlines."""

import random
import secrets

from src.core import team as c
from src.schemas.ratings import DuelReview
from src.services.team import catalog, treasure
from src.services.team.domain import Answer, BattleError, Match, Round, Status
from src.services.team.store import Store


def new_token(num_bytes: int) -> str:
    """Opaque IDs for rounds and choices. Random, never derived from the seed or the answer key."""
    return secrets.token_urlsafe(num_bytes)


def start_match(match: Match, now: int) -> None:
    match.status = Status.PLAYING
    match.deadline_ms = None
    for seat in match.seats:
        seat.score = 0
    if treasure.enabled(match.format, match.mode):
        treasure.start(match, now)
    else:
        start_round(match, 0, now)


def round_ms(match: Match) -> int:
    if match.practice:
        return match.practice.seconds * 1000
    return c.ROUND_MS_BY_DIFFICULTY.get(match.difficulty, c.ROUND_MS)


def start_round(match: Match, index: int, now: int) -> None:
    question = match.questions[index]
    order = list(range(len(question.options)))
    if not match.practice:
        random.Random(f'{match.seed}:{index}').shuffle(order)
    elif not match.practice.replay:
        secrets.SystemRandom().shuffle(order)
    # Replays retain the exact original display order. All three paths issue fresh choice IDs.
    choices = tuple((new_token(c.CHOICE_ID_BYTES), question.options[option]) for option in order)
    correct_position = order.index(question.correct)
    match.round = Round(
        id=new_token(c.ROUND_ID_BYTES),
        index=index,
        question=question,
        choices=choices,
        correct_choice_id=choices[correct_position][0],
        deadline_ms=now + round_ms(match),
    )
    match.phase_seq += 1


def round_bonus(remaining_ms: int, round_ms: int = c.ROUND_MS) -> int:
    """Speed bonus for a correct answer: linear in the time left, rounded to the nearest point."""
    remaining = max(0, min(remaining_ms, round_ms))
    return (c.SPEED_BONUS_MAX * remaining + round_ms // 2) // round_ms


def _open_round(store: Store, user_id: str, round_id: str, now: int) -> tuple[Match, Round]:
    match = store.match_for(user_id)
    current = match.treasure.players[user_id].round if match.treasure else match.round
    if match.status is not Status.PLAYING or current is None:
        raise BattleError('not_playing', 'Раунд зараз не триває.')
    if current.revealed or current.id != round_id:
        raise BattleError('stale_round', 'Це питання вже закрито.')
    if match.seat_of(user_id) is None:
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    if user_id in current.answers:
        raise BattleError('already_answered', 'Ви вже відповіли на це питання.')
    if now >= current.deadline_ms:
        raise BattleError('time_up', 'Час на відповідь минув.')
    return match, current


def use_hint(store: Store, user_id: str, round_id: str, now: int) -> Match:
    """One private hint per player and round, including after a reconnect."""
    match, current = _open_round(store, user_id, round_id, now)
    if match.mode == 'classic' or match.treasure is not None or match.format != c.FORMAT_DUEL:
        raise BattleError('hint_unavailable', 'У цьому форматі підказки вимкнено.')
    if user_id not in current.hints:
        distractors = [key for key, _ in current.choices if key != current.correct_choice_id]
        current.hints[user_id] = secrets.choice(distractors)
    return match


def answer(store: Store, user_id: str, round_id: str, choice_id: str, now: int) -> None:
    """Apply the chosen rules. Classic rewards accuracy alone within the common deadline."""
    match, current = _open_round(store, user_id, round_id, now)
    if choice_id not in {choice for choice, _ in current.choices}:
        raise BattleError('bad_choice', 'Такої відповіді немає в цьому питанні.')

    if match.treasure:
        treasure.answer(match.treasure, user_id, current, choice_id, now)
        _record_review(match, current, user_id)
        match.phase_seq += 1
        return

    _score(match, current, user_id, choice_id, now, now)


def replay_at(match: Match, current: Round) -> int | None:
    """A recorded timeout is handled by the ordinary common deadline."""
    if not match.practice or not match.practice.replay or match.seats[-1].user_id in current.answers:
        return None
    step = match.practice.replay[current.index]
    if step.choice is None:
        return None
    return current.deadline_ms - round_ms(match) + step.elapsed_ms


def replay_if_due(match: Match, current: Round, now: int) -> None:
    due = replay_at(match, current)
    if due is None or due > now:
        return
    assert match.practice is not None
    choice = match.practice.replay[current.index].choice
    assert choice is not None
    match.phase_seq += 1
    _score(match, current, match.seats[-1].user_id, current.choices[choice][0], due, now)


def _score(match: Match, current: Round, user_id: str, choice_id: str, answered_at: int, now: int) -> None:
    """Use the recorded answer time for points and the actual reveal time for the next phase."""
    correct = choice_id == current.correct_choice_id
    seat = match.seat_of(user_id)
    assert seat is not None
    if match.format in (c.FORMAT_RACE, c.FORMAT_SUDDEN):
        points = int(correct)
    elif match.format == c.FORMAT_BATTLE:
        # Every third consecutive correct answer deals double damage.
        points = (2 if seat.streak % 3 == 2 else 1) if correct else 0
    elif match.mode == 'classic':
        points = c.BASE_POINTS if correct else 0
    else:
        points = (
            c.BASE_POINTS + round_bonus(current.deadline_ms - answered_at, round_ms(match)) if correct else 0
        )
        if user_id in current.hints:
            points = max(0, points - c.HINT_COST)
    elapsed = max(0, round_ms(match) - (current.deadline_ms - answered_at))
    current.answers[user_id] = Answer(choice_id=choice_id, correct=correct, points=points, elapsed_ms=elapsed)
    if match.format == c.FORMAT_RACE and seat.score + points >= c.RACE_TARGET:
        # First accepted finishing answer wins, even if both started the round at 14.
        end_round(match, now)
        return
    if len(current.answers) == len(match.seats):
        end_round(match, now)


def collect_loot(store: Store, user_id: str, wave_id: str, drop_id: str, now: int) -> Match:
    match = store.match_for(user_id)
    game = match.treasure
    if match.status is not Status.PLAYING or game is None:
        raise BattleError('not_playing', 'Збір скарбів зараз недоступний.')
    if now >= game.deadline_ms:
        raise BattleError('time_up', 'Час на збір скарбів минув.')
    seat = match.seat_of(user_id)
    assert seat is not None
    wave = game.players[user_id].wave
    if wave is None or wave.id != wave_id:
        raise BattleError('stale_wave', 'Ця хвиля вже недоступна.')
    if not treasure.collect(wave, seat, drop_id, now):
        raise BattleError('loot_unavailable', 'Предмет уже зібрано або він зараз недоступний.')
    return match


def _record_review(match: Match, current: Round, user_id: str) -> None:
    response = current.answers[user_id]
    choices = dict(current.choices)
    a, b, c, d = choices.values()
    match.reviews.setdefault(user_id, []).append(
        DuelReview(
            topic=catalog.category(current.question.formula_id, current.question.topic),
            choices=(a, b, c, d),
            stem=current.question.stem,
            given=choices.get(response.choice_id) if response.choice_id else None,
            expected=choices[current.correct_choice_id],
            formula_id=current.question.formula_id,
            elapsed_ms=response.elapsed_ms,
        )
    )


def end_round(match: Match, now: int) -> None:
    current = match.round
    assert current is not None
    for seat in match.seats:
        if seat.user_id not in current.answers:
            current.answers[seat.user_id] = Answer(
                choice_id=None, correct=False, points=0, elapsed_ms=round_ms(match)
            )
    # Points count toward the seat score only at reveal, so live scores show the previous total until then.
    for seat in match.seats:
        response = current.answers[seat.user_id]
        seat.streak = seat.streak + 1 if response.correct else 0
        seat.score += response.points
        _record_review(match, current, seat.user_id)
    current.reveal_until_ms = now + c.REVEAL_MS
    match.phase_seq += 1


def decided(match: Match) -> bool:
    scores = [seat.score for seat in match.seats]
    if match.format == c.FORMAT_RACE:
        return max(scores) >= c.RACE_TARGET
    if match.format == c.FORMAT_BATTLE:
        return max(scores) >= c.BATTLE_HP
    if match.format == c.FORMAT_SUDDEN:
        return len(set(scores)) > 1
    return False
