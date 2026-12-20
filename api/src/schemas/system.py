from pydantic import BaseModel


class HealthResponse(BaseModel):
    ok: bool
    activeRooms: int
