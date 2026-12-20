"""Integration fixtures run the production factory against the migrated, disposable database."""

from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine

from src.core.config import get_settings
from src.main import create_app
from tests.helpers import make_client


@pytest.fixture
async def app(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[FastAPI]:
    # The engine fixture has already truncated the previous test's rows.
    monkeypatch.setenv('DATABASE_URL', database_url)
    get_settings.cache_clear()
    try:
        application = create_app()
        async with application.router.lifespan_context(application):
            yield application
    finally:
        get_settings.cache_clear()


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with make_client(app) as http:
        yield http
