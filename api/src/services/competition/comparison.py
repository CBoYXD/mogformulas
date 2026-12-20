"""Comparisons need mutual consent. Neither private picks nor one-sided weaknesses cross the boundary."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.crud.competition import friends, history, recordings
from src.schemas.competition import Accuracy, Comparison, Encounter, RivalStats, Subject
from src.services.competition.friends import require_friend
from src.services.team.catalog import CATALOG

RECENT_ATTEMPTS = 5


def totals(recent_first: list[Encounter]) -> tuple[RivalStats, RivalStats, int]:
    mine, theirs = RivalStats(), RivalStats()
    draws = 0
    for match in reversed(recent_first):
        if match.my_score == match.their_score:
            draws += 1
            mine.streak = theirs.streak = 0
            continue
        winner, loser = (mine, theirs) if match.my_score > match.their_score else (theirs, mine)
        loser.streak = 0
        winner.streak += 1
        winner.wins += 1
        winner.best_streak = max(winner.best_streak, winner.streak)
    return mine, theirs, draws


async def shared_difficulties(session: AsyncSession, uid: UUID, peer: UUID) -> list[str]:
    """Score recent misses per learner, then prefer cards with strong evidence on both sides."""
    reported = await friends.selections(session, uid, peer)
    weights = {
        player: {key: 1.0 for key in reported.get(player, ()) if key in CATALOG} for player in (uid, peer)
    }
    for row in await history.recent_by_formula(session, uid, peer, RECENT_ATTEMPTS):
        if row.key not in CATALOG:
            continue
        missed = row.answered - row.correct
        if missed > 0:
            # A second miss counts more than a single miss. Recent successes dilute the weight.
            player = weights[row.uid]
            player[row.key] = player.get(row.key, 0.0) + missed / (row.answered + 1)
    mine, theirs = weights[uid], weights[peer]
    return sorted(
        mine.keys() & theirs.keys(),
        key=lambda key: (-min(mine[key], theirs[key]), -mine[key] - theirs[key], key),
    )


async def compare(session: AsyncSession, uid: UUID, peer: UUID) -> Comparison:
    friend = await require_friend(session, uid, peer)
    encounters = await history.encounters(session, uid, peer)
    mine, theirs, draws = totals(encounters)
    subjects: dict[str, Subject] = {}
    for row in await history.by_topic(session, uid, peer):
        topic = subjects.setdefault(row.key, Subject(topic=row.key, mine=Accuracy(), theirs=Accuracy()))
        accuracy = topic.mine if row.uid == uid else topic.theirs
        accuracy.answered = row.answered
        accuracy.correct = row.correct
    return Comparison(
        friend=friend,
        me=mine,
        them=theirs,
        draws=draws,
        history=encounters,
        topics=[subjects[key] for key in sorted(subjects)],
        common_formula_ids=await shared_difficulties(session, uid, peer),
        recordings=await recordings.list_for(session, peer, shared_only=True),
    )
