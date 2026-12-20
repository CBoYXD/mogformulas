"""Deterministic, conflict-safe merge for offline-first user learning progress."""

from datetime import UTC, datetime
from typing import cast

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.users import MAX_COUNT
from src.crud import progress as repo
from src.crud import users as users_repo
from src.models.users import User
from src.schemas.progress import ProgressPayload, ProgressState

MAX_BOT_HISTORY = 50
MAX_SRS_KEYS = 1500
GAME_RECORD_KEYS = ('blitz', 'survival', 'reactor', 'lab')


def _num(value: object) -> float:
    if isinstance(value, bool):
        return 0.0
    if isinstance(value, (int, float)):
        return float(value)
    return 0.0


def _int_or_none(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int) and value >= 0:
        return value
    return None


def merge_srs(server: dict[str, object], incoming: dict[str, dict[str, object]]) -> dict[str, object]:
    merged: dict[str, object] = dict(server)
    for key, candidate in incoming.items():
        if not key or len(key) > 96 or not isinstance(candidate, dict):
            continue
        c_ts = _num(candidate.get('lastReviewedAt'))
        if c_ts <= 0:
            continue
        existing = merged.get(key)
        if not isinstance(existing, dict):
            merged[key] = candidate
            continue
        e_ts = _num(existing.get('lastReviewedAt'))
        c_attempts = _num(candidate.get('correctCount')) + _num(candidate.get('wrongCount'))
        e_attempts = _num(existing.get('correctCount')) + _num(existing.get('wrongCount'))
        if c_ts > e_ts or (c_ts == e_ts and c_attempts > e_attempts):
            merged[key] = candidate
    if len(merged) > MAX_SRS_KEYS:
        ranked = sorted(
            merged.items(),
            key=lambda kv: _num(kv[1].get('lastReviewedAt')) if isinstance(kv[1], dict) else 0.0,
            reverse=True,
        )[:MAX_SRS_KEYS]
        return dict(ranked)
    return merged


def merge_courses(server: dict[str, object], incoming: dict[str, object]) -> dict[str, object]:
    s_reviews = server.get('reviews')
    i_reviews = incoming.get('reviews')
    merged_reviews: dict[str, object] = dict(s_reviews) if isinstance(s_reviews, dict) else {}
    if isinstance(i_reviews, dict):
        for key, candidate in i_reviews.items():
            if not key or len(key) > 128 or not isinstance(candidate, dict):
                continue
            existing = merged_reviews.get(key)
            if not isinstance(existing, dict):
                merged_reviews[key] = candidate
                continue
            c_completed = _num(candidate.get('completed'))
            e_completed = _num(existing.get('completed'))
            c_passes = _num(candidate.get('passes'))
            e_passes = _num(existing.get('passes'))
            if c_completed > e_completed or (c_completed == e_completed and c_passes > e_passes):
                merged_reviews[key] = candidate
    last = incoming.get('last') if isinstance(incoming.get('last'), dict) else server.get('last')
    result: dict[str, object] = {'reviews': merged_reviews}
    if isinstance(last, dict):
        result['last'] = last
    return result


def _merge_daily(server_daily: object, incoming_daily: object) -> dict[str, object] | None:
    s_ok = isinstance(server_daily, dict) and isinstance(server_daily.get('date'), str)
    i_ok = isinstance(incoming_daily, dict) and isinstance(incoming_daily.get('date'), str)
    if not s_ok and not i_ok:
        return None
    if s_ok and not i_ok:
        return cast(dict[str, object], server_daily)
    if i_ok and not s_ok:
        return cast(dict[str, object], incoming_daily)
    s_dict = cast(dict[str, object], server_daily)
    i_dict = cast(dict[str, object], incoming_daily)
    s_date = str(s_dict['date'])
    i_date = str(i_dict['date'])
    if i_date > s_date:
        return i_dict
    if s_date > i_date:
        return s_dict
    i_marks = i_dict.get('marks')
    s_marks = s_dict.get('marks')
    i_score = sum(1 for m in i_marks if m) if isinstance(i_marks, list) else 0
    s_score = sum(1 for m in s_marks if m) if isinstance(s_marks, list) else 0
    return i_dict if i_score >= s_score else s_dict


def merge_games(server: dict[str, object], incoming: dict[str, object]) -> dict[str, object]:
    merged: dict[str, object] = {}
    for key in GAME_RECORD_KEYS:
        s_val = _int_or_none(server.get(key))
        i_val = _int_or_none(incoming.get(key))
        vals = [v for v in (s_val, i_val) if v is not None]
        if vals:
            merged[key] = max(vals)
    daily = _merge_daily(server.get('daily'), incoming.get('daily'))
    if daily is not None:
        merged['daily'] = daily
    return merged


def merge_bot_history(
    server: list[dict[str, object]], incoming: list[dict[str, object]]
) -> list[dict[str, object]]:
    by_id: dict[str, dict[str, object]] = {}
    for source in (server, incoming):
        for entry in source:
            if not isinstance(entry, dict):
                continue
            mid = entry.get('id')
            if isinstance(mid, str) and 0 < len(mid) <= 128 and mid not in by_id:
                by_id[mid] = entry

    def sort_key(item: dict[str, object]) -> float:
        raw = item.get('playedAt')
        if not isinstance(raw, str):
            return 0.0
        try:
            dt = datetime.fromisoformat(raw.replace('Z', '+00:00'))
            return (dt if dt.tzinfo else dt.replace(tzinfo=UTC)).timestamp()
        except ValueError:
            return 0.0

    return sorted(by_id.values(), key=sort_key, reverse=True)[:MAX_BOT_HISTORY]


def merge_appearance(server: dict[str, object], incoming: dict[str, object]) -> dict[str, object]:
    if not incoming:
        return dict(server)
    return dict(incoming)


async def get_state(session: AsyncSession, user: User) -> ProgressState:
    row = await repo.get_progress(session, user.id)
    if row is None:
        return ProgressState()
    return ProgressState(
        srs=row.srs,
        courses=row.courses,
        games=row.games,
        bot_history=row.bot_history,
        appearance=row.appearance,
        revision=row.revision,
        updated_at=row.updated_at,
    )


async def sync_state(session: AsyncSession, user: User, payload: ProgressPayload) -> ProgressState:
    existing = await repo.get_progress(session, user.id, for_update=True)
    srs = merge_srs(existing.srs if existing else {}, payload.srs)
    courses = merge_courses(existing.courses if existing else {}, payload.courses)
    games = merge_games(existing.games if existing else {}, payload.games)
    bot_history = merge_bot_history(existing.bot_history if existing else [], payload.bot_history)
    appearance = merge_appearance(existing.appearance if existing else {}, payload.appearance)
    row = await repo.upsert_progress(
        session,
        user.id,
        srs=srs,
        courses=courses,
        games=games,
        bot_history=bot_history,
        appearance=appearance,
    )
    if payload.studied_count is not None or payload.mastered_count is not None:
        studied = (
            min(max(payload.studied_count, user.studied_count), MAX_COUNT)
            if payload.studied_count is not None
            else None
        )
        mastered = (
            min(max(payload.mastered_count, user.mastered_count), MAX_COUNT)
            if payload.mastered_count is not None
            else None
        )
        await users_repo.update_profile(
            session,
            user,
            callsign=None,
            preferred_world=None,
            studied_count=studied,
            mastered_count=mastered,
        )
    await session.commit()
    return ProgressState(
        srs=row.srs,
        courses=row.courses,
        games=row.games,
        bot_history=row.bot_history,
        appearance=row.appearance,
        revision=row.revision,
        updated_at=row.updated_at,
    )


async def reset_state(session: AsyncSession, user: User) -> None:
    await repo.delete_progress(session, user.id)
    await users_repo.update_profile(
        session,
        user,
        callsign=None,
        preferred_world=None,
        studied_count=0,
        mastered_count=0,
    )
    await session.commit()
