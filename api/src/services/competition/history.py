"""Match history service layer separating HTTP routes from CRUD queries."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.crud.competition import history as history_repo
from src.schemas.competition import DuelHistoryDetail, DuelHistoryList


async def list_matches(session: AsyncSession, user_id: UUID) -> DuelHistoryList:
    return DuelHistoryList(matches=await history_repo.list_history(session, user_id))


async def get_detail(session: AsyncSession, user_id: UUID, match_id: UUID) -> DuelHistoryDetail | None:
    return await history_repo.match_detail(session, user_id, match_id)
