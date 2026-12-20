"""Static constraints, counted separately from request tests. No application code is executed here."""

import ast
import re
from collections.abc import Iterator
from importlib.util import resolve_name
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
API = 'src.api'
TEAM = 'src.services.team'
TRANSACTION = {'commit', 'rollback', 'begin', 'begin_nested'}
QUERIES = {
    'execute',
    'exec_driver_sql',
    'scalars',
    'scalar',
    'stream_scalars',
    'flush',
    'with_for_update',
    'query',
    'refresh',
    'get_one',
    'add_all',
    'bulk_save_objects',
}
SESSION_METHODS = {'stream', 'get', 'add', 'delete', 'merge', 'connection', 'run_sync', 'get_bind'}
SQL = re.compile(
    r'^\s*(select\s+.+?\s+from|insert\s+into|update\s+\S+\s+set|delete\s+from|'
    r'with\s+\w+\s+as\s*\(|truncate\s+\w+|alter\s+table|create\s+table|drop\s+table)\b',
    re.I | re.S,
)


def imports(module: str, node: ast.AST) -> Iterator[str]:
    if isinstance(node, ast.Import):
        yield from (item.name for item in node.names)
    if isinstance(node, ast.ImportFrom):
        package = module.rpartition('.')[0]
        name = resolve_name('.' * node.level + (node.module or ''), package)
        for item in node.names:
            yield name + '.' + item.name


def forbidden(module: str, name: str) -> bool:
    layer = module.split('.')[1]
    if module.startswith(TEAM + '.') and module != TEAM + '.hub':
        # Pure rules have no connection to the coordinator, SQL or the event loop.
        if name.startswith((TEAM + '.hub', 'src.crud', 'src.database', 'src.models', 'sqlalchemy')):
            return True
        if module != TEAM + '.timers' and name.startswith(TEAM + '.timers'):
            return True
        if name.startswith('asyncio') and module not in {
            TEAM + '.timers',
            TEAM + '.publisher',
            TEAM + '.store',
        }:
            return True
    if layer in ('api', 'services') and name.startswith(('sqlalchemy', 'psycopg', 'asyncpg')):
        return name not in {
            'sqlalchemy.ext.asyncio.AsyncSession',
            'sqlalchemy.ext.asyncio.async_sessionmaker',
            'sqlalchemy.exc.IntegrityError',
        }
    if layer in ('crud', 'database', 'models', 'core', 'services', 'schemas'):
        if name.startswith(('src.api.', 'src.main', 'fastapi', 'starlette')):
            return True
    if layer in ('crud', 'database', 'models', 'core', 'schemas') and name.startswith('src.services'):
        return True
    if layer == 'api':
        if name.startswith(('src.crud', 'src.database')):
            return True
        if not module.startswith(API + '.admin.') and name.startswith(('src.admin', API + '.admin')):
            return True
        if module == API + '.router' and name.startswith(API + '.companion'):
            return True
    return False


def violations(module: str, source: str) -> Iterator[str]:
    layer = module.split('.')[1]
    nodes = list(ast.walk(ast.parse(source)))
    sessions = {'session', 'db', 'connection', 'conn'}
    orm = {'row', 'user'}
    for node in nodes:
        if isinstance(node, ast.arg) and node.annotation:
            annotation = ast.unparse(node.annotation)
            if annotation in {'AsyncSession', 'DbSession', 'Session', 'AsyncConnection'}:
                sessions.add(node.arg)
            if annotation in {'User', 'RankedMinute', 'CurrentUser', 'OnlineRating', 'OfflineRating'}:
                orm.add(node.arg)
        for name in imports(module, node):
            if forbidden(module, name):
                yield f'{node.lineno} forbidden import {name}'
    for node in nodes:
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
            method = node.func.attr
            target = ast.unparse(node.func.value)
            if module.startswith(TEAM + '.') and (
                method in {'send_json', 'receive_json', 'send_text', 'receive_text', 'model_dump_json'}
                or (target == 'json' and method in {'dumps', 'loads'})
            ):
                yield f'{node.lineno} wire encoding belongs in the WS adapter ({method})'
            if layer in {'api', 'crud'} and method in TRANSACTION:
                yield f'{node.lineno} transaction outside service ({method})'
            if layer in {'api', 'services'} and (
                method in QUERIES or (target in sessions and method in SESSION_METHODS)
            ):
                yield f'{node.lineno} query outside crud ({method})'
        if layer not in {'api', 'services'}:
            continue
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and SQL.search(node.value):
            yield f'{node.lineno} SQL outside crud'
        if isinstance(node, ast.Attribute) and isinstance(node.ctx, ast.Store):
            if isinstance(node.value, ast.Name) and node.value.id in orm:
                yield f'{node.lineno} mapped write outside crud ({node.attr})'
        if layer == 'api' and isinstance(node, ast.Attribute) and node.attr == 'store':
            yield f'{node.lineno} match store is private to the coordinating services'


def test_package_boundaries() -> None:
    failures = []
    for path in sorted((ROOT / 'src').rglob('*.py')):
        module = '.'.join(path.relative_to(ROOT).with_suffix('').parts)
        failures.extend(f'{module}:{issue}' for issue in violations(module, path.read_text()))
    assert not failures, '\n'.join(failures)


def test_guard_recognizes_aliases_relative_imports_and_session_calls() -> None:
    cases = (
        ('api.router', 'from .admin.users import router as auth'),
        ('api.router', 'from src.api import admin as public'),
        ('api.router', 'import src.admin.router as public'),
        ('api.ratings', 'import sqlalchemy as db'),
        ('api.ratings', 'from sqlalchemy import select as s'),
        ('api.ratings', 'from ..crud import ratings as r'),
        ('api.ratings', 'async def post(s: DbSession): await s.get(Row, 1)'),
        ('api.ratings', 'async def post(): await pool.execute(query)'),
        ('api.ratings', "sql = 'SELECT id FROM users'"),
        ('api.ratings', 'await db.commit()'),
        ('crud.users', 'async with uow.begin(): pass'),
        ('services.team.rooms', 'from .hub import Hub'),
        ('services.team.rooms', 'from src import crud'),
        ('services.team.rounds', 'from sqlalchemy.ext.asyncio import AsyncSession'),
        ('services.team.rounds', 'from . import timers'),
        ('services.team.rounds', 'from asyncio import create_task as schedule'),
        ('services.team.hub', "await conn.send_json({'type': 'welcome'})"),
        ('services.team.service', 'command = json.loads(raw)'),
        ('services.users', 'def change(u: User): u.callsign = "name"'),
        ('services.users', 'from fastapi import Request'),
        ('services.users', 'await session.flush()'),
    )
    for name, code in cases:
        assert list(violations('src.' + name, code)), code
    assert not list(violations('src.api.ratings', "@router.get('/me')\nasync def me(): pass"))
    assert not list(violations('src.services.users', 'await session.commit()'))
    assert not list(violations('src.crud.users', 'await session.execute(select(User))'))
