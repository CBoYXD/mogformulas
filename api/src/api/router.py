"""Public HTTP endpoints and the match socket. The local companion is an independent process."""

from fastapi import APIRouter

from src.api.assistant import router as assistant_router
from src.api.auth import router as auth_router
from src.api.competition import router as competition_router
from src.api.leaderboards import router as leaderboards_router
from src.api.progress import router as progress_router
from src.api.ratings import router as ratings_router
from src.api.system import router as system_router
from src.api.team import router as team_ws_router
from src.api.users import router as users_router

main_router = APIRouter()
for router in (
    system_router,
    auth_router,
    assistant_router,
    users_router,
    progress_router,
    ratings_router,
    leaderboards_router,
    competition_router,
):
    main_router.include_router(router, prefix='/api')
main_router.include_router(team_ws_router)
