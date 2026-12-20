"""Public standings and catalog, plus participant-specific competition endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response

from src.api.dependencies.auth import CurrentUser
from src.api.dependencies.database import DbSession
from src.schemas.competition import (
    Catalog,
    Comparison,
    DuelHistoryDetail,
    DuelHistoryList,
    FormulaOption,
    Friends,
    Invite,
    Weaknesses,
)
from src.services.competition import comparison, friends, history
from src.services.team.catalog import CATALOG


async def _no_store(response: Response) -> None:
    response.headers['Cache-Control'] = 'no-store'


router = APIRouter(prefix='/competition', tags=['competition'], dependencies=[Depends(_no_store)])


@router.get('/catalog')
async def catalog() -> Catalog:
    return Catalog(
        formulas=[
            FormulaOption(formula_id=card.id, stem=card.title, level=card.level) for card in CATALOG.values()
        ]
    )


@router.get('/friends')
async def contacts(user: CurrentUser, session: DbSession) -> Friends:
    return await friends.overview(session, user.id)


@router.post('/friends', status_code=204)
async def send_invitation(data: Invite, user: CurrentUser, session: DbSession) -> None:
    await friends.invite(session, user.id, data.username)


@router.post('/friends/{uid}/accept', status_code=204)
async def accept_invitation(uid: UUID, user: CurrentUser, session: DbSession) -> None:
    await friends.accept(session, user.id, uid)


@router.delete('/friends/{uid}', status_code=204)
async def remove_contact(uid: UUID, user: CurrentUser, session: DbSession) -> None:
    await friends.remove(session, user.id, uid)


@router.put('/weaknesses', status_code=204)
async def update_weaknesses(data: Weaknesses, user: CurrentUser, session: DbSession) -> None:
    await friends.set_weaknesses(session, user.id, data.formula_ids)


@router.get('/friends/{uid}')
async def compare(uid: UUID, user: CurrentUser, session: DbSession) -> Comparison:
    return await comparison.compare(session, user.id, uid)


@router.get('/history')
async def duel_history(user: CurrentUser, session: DbSession) -> DuelHistoryList:
    return await history.list_matches(session, user.id)


@router.get('/history/{match_id}')
async def duel_history_detail(match_id: UUID, user: CurrentUser, session: DbSession) -> DuelHistoryDetail:
    detail = await history.get_detail(session, user.id, match_id)
    if detail is None:
        raise HTTPException(status_code=404, detail='Матч не знайдено.')
    return detail
