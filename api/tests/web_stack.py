"""Isolated Vite and Uvicorn processes sharing one freshly migrated disposable database."""

import os
import signal
import socket
import subprocess
import sys
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from tests.database import API_ROOT, temporary_database

FRONTEND = API_ROOT.parent / 'frontend'


def endpoint(host: str = '127.0.0.1') -> tuple[str, str]:
    ipv6 = ':' in host
    with socket.socket(socket.AF_INET6 if ipv6 else socket.AF_INET) as sock:
        sock.bind((host, 0))
        port = str(sock.getsockname()[1])
    address = f'[{host}]' if ipv6 else host
    return port, f'http://{address}:{port}'


@contextmanager
def server(cmd: list[str], cwd: Path, env: dict[str, str], health_url: str) -> Iterator[None]:
    process = subprocess.Popen(cmd, cwd=cwd, env=env, start_new_session=True)
    try:
        with httpx.Client(timeout=2, trust_env=False) as client:
            deadline = time.monotonic() + 60
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f'{cmd[0]} stopped before accepting requests')
                try:
                    if client.get(health_url).status_code == 200:
                        break
                except httpx.TransportError:
                    pass
                time.sleep(0.15)
            else:
                raise TimeoutError(health_url)
        yield
    finally:
        if process.poll() is None:
            os.killpg(process.pid, signal.SIGTERM)
            try:
                process.wait(timeout=8)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()


@contextmanager
def stack(
    mode: str = 'preview', *, frontend_host: str = '127.0.0.1', test_tutor: bool = False
) -> Iterator[tuple[str, str]]:
    with temporary_database() as db, TemporaryDirectory(prefix='mog-vite-') as cache:
        api_port, api = endpoint()
        env = dict(os.environ, ENVIRONMENT='local', DATABASE_URL=db, COOKIE_SECURE='false', API_URL=api)
        public = {
            k: v
            for k, v in env.items()
            if k not in {'DATABASE_URL', 'TEST_DATABASE_URL', 'MOG_TUTOR_ENCRYPTION_KEY'}
        }
        public['MOG_VITE_CACHE'] = cache
        public.pop('SITE_ADDRESS', None)
        cli = ['node', 'node_modules/vite/bin/vite.js']
        launch = cli
        if mode == 'preview':
            # Keep output private to this test (including service worker and precache manifest).
            dest = str(Path(cache) / 'dist')
            build = [*cli, 'build', '--emptyOutDir', '--logLevel', 'warn', '--outDir', dest]
            subprocess.run(build, env=public, cwd=FRONTEND, check=True)
            launch = [*cli, 'preview', '--outDir', dest]
        elif mode != 'dev':
            raise ValueError('Use E2E_VITE_MODE=dev or preview')
        backend = [
            sys.executable,
            '-m',
            'uvicorn',
            'tests.browser_tutor:app_with_tutor' if test_tutor else 'src.main:create_app',
            '--factory',
            '--host',
            '127.0.0.1',
            '--port',
            api_port,
            '--log-level',
            'warning',
        ]
        with server(backend, API_ROOT, env, api + '/api/health'):
            port, base = endpoint(frontend_host)
            vite = [
                *launch,
                '--host',
                frontend_host,
                '--port',
                port,
                '--strictPort',
            ]
            with server(vite, FRONTEND, public, base):
                yield base, db
