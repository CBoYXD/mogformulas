from fastapi import APIRouter, Request

from src.schemas.system import HealthResponse

router = APIRouter(tags=['system'])


@router.get('/health')
async def health(request: Request) -> HealthResponse:
    hub = request.app.state.hub
    return HealthResponse(ok=True, activeRooms=hub.active_rooms)
