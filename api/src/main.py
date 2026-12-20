import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from src.api.errors import register_exception_handlers
from src.api.router import main_router
from src.core.config import get_settings
from src.database.core import create_engine_and_sessionmaker
from src.services.assistant import sessions
from src.services.team.hub import Hub

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    engine, sessionmaker = create_engine_and_sessionmaker(get_settings().database_url)
    app.state.sessionmaker = sessionmaker
    app.state.hub = Hub(sessionmaker)
    try:
        yield
    finally:
        try:
            sessions.clear(getattr(app.state, 'tutor_sessions', {}))
            getattr(app.state, 'tutor_permits', {}).clear()
            await app.state.hub.shutdown()
        finally:
            await engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(
        title='mogformulas API',
        lifespan=lifespan,
        docs_url='/api/docs',
        openapi_url='/api/openapi.json',
    )
    register_exception_handlers(app)

    app.include_router(main_router)
    return app
