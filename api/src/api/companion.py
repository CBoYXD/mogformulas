"""Optional loopback tutor for one explicitly authorized site. No database or site keys required."""

import argparse
import re
import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import HTMLResponse

from src.api.dependencies.assistant import SessionContext
from src.api.errors import register_exception_handlers
from src.schemas.assistant import Ask, Connect, Redeem
from src.services.assistant import sessions
from src.services.assistant.pairing import Pairing
from src.services.assistant.sessions import Disabled

HOST = '127.0.0.1'
PORT = 4147
LOCAL = f'http://{HOST}:{PORT}'
PAGE = Path(__file__).with_name('companion.html').read_text(encoding='utf-8')


def validated_origin(value: str) -> str:
    value = value.strip().removesuffix('/')
    url = urlsplit(value)
    if (
        not re.fullmatch(r'https?://(?:[a-z0-9][a-z0-9.-]*|\[::1\])(?::[0-9]{1,5})?', value)
        or (url.scheme == 'http' and url.hostname not in ('localhost', '127.0.0.1', '::1'))
        or url.port == 0
        or value == LOCAL
    ):
        raise ValueError('Вкажіть точний HTTPS origin сайту або HTTP origin локальної розробки.')
    return value


def require(request: Request, response: Response, origin: str) -> None:
    response.headers['Cache-Control'] = 'no-store'
    if request.headers.get('origin') != origin or request.headers.get('x-mog-tutor') != '1':
        raise Disabled
    if origin == LOCAL and request.headers.get('sec-fetch-site', 'same-origin') != 'same-origin':
        raise Disabled


def permit(request: Request) -> str:
    return request.headers.get('x-tutor-permit', '')


def create_companion(origin: str) -> FastAPI:
    origin = validated_origin(origin)
    pairing = Pairing(origin)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            pairing.forget()
            sessions.clear(getattr(app.state, 'tutor_sessions', {}))

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[origin],
        allow_methods=['POST', 'DELETE'],
        allow_headers=['Content-Type', 'X-Mog-Tutor', 'X-Tutor-Session', 'X-Tutor-Permit'],
        allow_private_network=True,
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=[HOST], www_redirect=False)
    register_exception_handlers(app)

    @app.get('/')
    async def index() -> HTMLResponse:
        nonce = secrets.token_urlsafe(18)
        return HTMLResponse(
            PAGE.replace('__ORIGIN__', escape(origin)).replace('__NONCE__', nonce),
            headers={
                'Cache-Control': 'no-store',
                'Referrer-Policy': 'same-origin',
                'X-Frame-Options': 'DENY',
                'X-Content-Type-Options': 'nosniff',
                'Cross-Origin-Opener-Policy': 'same-origin',
                'Content-Security-Policy': (
                    f"default-src 'none'; script-src 'nonce-{nonce}'; style-src 'nonce-{nonce}'; "
                    "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
                ),
            },
        )

    @app.post('/pair')
    async def prepare(data: Connect, request: Request, response: Response) -> dict[str, str]:
        require(request, response, LOCAL)
        return {'code': await pairing.prepare(data)}

    @app.post('/revoke')
    async def revoke_all(request: Request, response: Response, context: SessionContext) -> dict[str, bool]:
        require(request, response, LOCAL)
        pairing.revoke(context)
        return {'ok': True}

    @app.post('/api/assistant/redeem')
    async def redeem(
        data: Redeem, request: Request, response: Response, context: SessionContext
    ) -> dict[str, object]:
        require(request, response, origin)
        return await pairing.redeem(context, data.code, permit(request))

    @app.post('/api/assistant/ask')
    async def ask(data: Ask, request: Request, response: Response, context: SessionContext) -> dict[str, str]:
        require(request, response, origin)
        return await pairing.ask(context, data, permit(request))

    @app.delete('/api/assistant/session', status_code=204)
    async def disconnect(request: Request, response: Response, context: SessionContext) -> None:
        require(request, response, origin)
        sessions.revoke(context)

    return app


def main() -> None:
    parser = argparse.ArgumentParser(description='Локальний помічник mogformulas')
    parser.add_argument(
        '--origin', required=True, type=validated_origin, help='Наприклад, https://study.example.org'
    )
    origin = parser.parse_args().origin
    print(
        f'Відкрийте {LOCAL} для підключення до {origin}. Зупинити помічника можна через Ctrl+C.', flush=True
    )
    uvicorn.run(create_companion(origin), host=HOST, port=PORT, access_log=False, proxy_headers=False)


if __name__ == '__main__':
    main()
