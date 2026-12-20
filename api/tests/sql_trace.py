"""Optional measurement: pytest -p tests.sql_trace --sql-report=... (single worker).

Count passing tests with completed PostgreSQL operations on mapped tables in a
request, or in a settlement task descended from that WebSocket. Record authentication
and known in-test preparation separately. This measures execution, not assertions,
query counts or the fraction of application code covered. No raw SQL or parameters
are retained. The legacy section keeps the prior, direct-ASGI-only counting rule.
"""

import json
from collections import Counter
from collections.abc import Generator
from contextvars import ContextVar
from dataclasses import dataclass
from pathlib import Path
from types import FrameType
from typing import Any

import pytest
from greenlet import getcurrent  # type: ignore[import-untyped]
from sqlalchemy import Table, event
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.orm import Session
from sqlalchemy.sql import visitors

from src.database import Base

type Rows = dict[str, dict[str, set[str]]]


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption('--sql-report', type=Path, help='Write request-to-PostgreSQL evidence to a JSON file')


@dataclass(frozen=True)
class Origin:
    test: str
    route: str
    app: str
    hub: int | None


@dataclass(frozen=True)
class Query:
    route: str
    app: str
    phase: str
    operation: str
    tables: tuple[str, ...]

    @property
    def lookup(self) -> bool:
        # The WebSocket gate also outer-joins online_ratings in this one statement.
        return self.operation == 'SELECT' and 'sessions' in self.tables


def _tables(context: Any) -> tuple[str, ...]:
    """Inspect the executed SQLAlchemy expression, never match strings in literals or comments."""
    if context.compiled is None:
        return ()
    names = set()
    for node in visitors.iterate(context.compiled.statement):
        table = node if isinstance(node, Table) else getattr(node, 'table', None)
        if isinstance(table, Table) and table.metadata is Base.metadata:
            names.add(table.name)
    return tuple(sorted(names))


def _legacy(test: str, query: Query) -> bool:
    return (
        query.phase != 'settlement'
        and query.route != 'POST /api/auth/register'
        and (query.route != 'POST /api/auth/login' or '/auth/' in test)
        and (query.route != 'POST /api/ratings/offline' or '/leaderboards/' not in test)
    )


def _replay_seed(routes: set[str]) -> bool:
    # A recording-only game seeds the tape tested by play_ghost (e.g. a corrupt
    # recording). Keep its original match write separate, unless that match is
    # itself read back through the standings or the personal history.
    return 'PUT /api/competition/recordings/{recording_id}' in routes and routes.isdisjoint(
        {'GET /api/competition/season', 'GET /api/competition/friends/{uid}'}
    )


def _exclude(test: str, query: Query, *, socket: bool) -> str | None:
    route = query.route
    if route == 'POST /api/auth/register':
        return 'registration'
    if route in {'POST /api/auth/login', 'POST /api/auth/logout'}:
        return 'auth_endpoint'
    if query.lookup:
        return 'auth_lookup'
    if not query.tables:
        return 'unmapped'
    # Some tests use the API itself as a fixture inside the call phase. Be conservative
    # about mixed scenarios: treat friendship/recording preparations as setup even
    # when individual status codes are also checked. Keep pair and season readbacks.
    if route == 'POST /api/ratings/offline' and '/ratings/' not in test and '/contracts/' not in test:
        return 'setup'
    if '/api/ratings/minute' in route and '/assistant/' in test:
        return 'setup'
    if socket and route.startswith(
        (
            'POST /api/competition/',
            'PUT /api/competition/',
            'DELETE /api/competition/',
            'GET /api/competition/recordings',
        )
    ):
        return 'setup'
    return None


def _add(rows: Rows, test: str, route: str, evidence: str) -> None:
    rows.setdefault(test, {}).setdefault(route, set()).add(evidence)


def _metrics(rows: Rows, passed: int) -> dict[str, object]:
    return {
        'passed': passed,
        'http': sum(any(not r.startswith('WS ') for r in routes) for routes in rows.values()),
        'ws': sum(any(r.startswith('WS ') for r in routes) for routes in rows.values()),
        'either': len(rows),
        'factory': sum(
            any(op.startswith('factory ') for ops in r.values() for op in ops) for r in rows.values()
        ),
        'tests': rows,
    }


class Trace:
    def __init__(self) -> None:
        self.test = ''
        self.evidence: dict[str, set[Query]] = {}
        self.passed: set[str] = set()
        self.socket: ContextVar[Origin | None] = ContextVar('sql_trace_socket', default=None)
        self.commits: Counter[str] = Counter()

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_call(self, item: pytest.Item) -> Generator[None]:
        self.test = item.nodeid
        try:
            yield
        finally:
            self.test = ''

    def pytest_runtest_logreport(self, report: pytest.TestReport) -> None:
        if report.when == 'call' and report.passed:
            self.passed.add(report.nodeid)
        elif not report.passed:
            self.passed.discard(report.nodeid)

    def _origin(self, frame: FrameType | None) -> tuple[Origin, str] | None:
        # Async SQLAlchemy executes in a child greenlet with the current task's
        # context. Inspect its suspended parent, without changing the app or clients.
        phase = 'command'
        while frame:
            module, name = frame.f_globals.get('__name__'), frame.f_code.co_name
            if module == 'src.services.team.hub':
                if name == '_resume':
                    phase = 'resume'
                if name == '_settle':
                    # A timer inherits the socket context via asyncio.create_task.
                    # A direct hub test, stale context or unrelated task cannot qualify.
                    origin = self.socket.get()
                    if origin and origin.test == self.test and origin.hub == id(frame.f_locals.get('self')):
                        return origin, 'settlement'
                    return None
            if module == 'fastapi.applications' and name == '__call__':
                scope = frame.f_locals['scope']
                if scope['type'] not in {'http', 'websocket'}:
                    return None
                app = scope['app']
                hub = getattr(app.state, 'hub', None)
                real = app.title == 'mogformulas API' and hub is not None
                # Nested FastAPI routers can omit their parent prefix in scope['route'].path.
                path = scope['path']
                for key, value in scope.get('path_params', {}).items():
                    path = path.replace(str(value), '{' + key + '}')
                route = scope.get('method', 'WS') + ' ' + path
                origin = Origin(self.test, route, 'factory' if real else 'fixture', id(hub) if hub else None)
                if scope['type'] == 'websocket':
                    self.socket.set(origin)
                    return origin, phase
                return origin, 'http'
            frame = frame.f_back
        return None

    def statement(
        self, conn: Connection, cursor: object, statement: str, params: object, context: Any, many: bool
    ) -> None:
        if not self.test or conn.dialect.name != 'postgresql':
            return
        operation = statement.strip().split(maxsplit=1)[0].upper()
        if operation not in {'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'WITH'}:
            return
        if operation == 'INSERT' and ' DO UPDATE SET ' in statement.upper():
            # Distinguish actual rating updates from initialization (ON CONFLICT DO NOTHING).
            operation = 'UPSERT'
        parent = getcurrent().parent
        if request := self._origin(parent.gr_frame if parent else None):
            origin, phase = request
            query = Query(origin.route, origin.app, phase, operation, _tables(context))
            self.evidence.setdefault(origin.test, set()).add(query)

    def committed(self, session: Session) -> None:
        """A completed root ORM commit is extra evidence, never a reason to count a test."""
        if not self.test or session.in_nested_transaction() or self.socket.get() is None:
            return
        parent = getcurrent().parent
        request = self._origin(parent.gr_frame if parent else None)
        if request and request[1] == 'settlement':
            self.commits[request[0].test] += 1

    def result(self) -> dict[str, object]:
        rows: Rows = {}
        legacy: Rows = {}
        details: Rows = {}
        excluded: dict[str, Rows] = {}
        phases: dict[str, Rows] = {}
        legacy_only: dict[str, set[str]] = {}
        commits: dict[str, int] = {}
        seed_commits: dict[str, int] = {}
        for test in self.passed:
            queries = self.evidence.get(test, set())
            routes = {q.route for q in queries}
            socket = any(route.startswith('WS ') for route in routes)
            replay_seed = _replay_seed(routes)
            if count := self.commits[test]:
                (seed_commits if replay_seed else commits)[test] = count
            reasons = set()
            for q in queries:
                label = f'{q.app} {q.operation}'
                detail = f'{label} {",".join(q.tables) or "(unmapped)"}'
                seed = replay_seed and q.phase == 'settlement'
                reason = 'setup' if seed else _exclude(test, q, socket=socket)
                if _legacy(test, q):
                    _add(legacy, test, q.route, label)
                    if reason:
                        reasons.add(reason)
                if reason:
                    _add(excluded.setdefault(reason, {}), test, q.route, detail)
                else:
                    _add(rows, test, q.route, label)
                    _add(details, test, q.route, detail)
                if q.route.startswith('WS '):
                    phase = 'lookup' if q.lookup else q.phase
                    if seed:
                        phase = 'setup_settlement'
                    _add(phases.setdefault(phase, {}), test, q.route, detail)
            if test in legacy and test not in rows:
                legacy_only[test] = reasons
        return {
            **_metrics(rows, len(self.passed)),
            'legacy': _metrics(legacy, len(self.passed)),
            'legacy_only': legacy_only,
            'details': details,
            'excluded': excluded,
            'socket_phases': phases,
            'settlement_commits': commits,
            'setup_settlement_commits': seed_commits,
        }

    def report(self, path: Path) -> None:
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(json.dumps(self.result(), indent=2, default=sorted, sort_keys=True) + '\n')


def pytest_configure(config: pytest.Config) -> None:
    if path := config.getoption('--sql-report'):
        trace = Trace()
        config.pluginmanager.register(trace)
        event.listen(Engine, 'after_cursor_execute', trace.statement)
        event.listen(Session, 'after_commit', trace.committed)
        config.add_cleanup(lambda: event.remove(Engine, 'after_cursor_execute', trace.statement))
        config.add_cleanup(lambda: event.remove(Session, 'after_commit', trace.committed))
        config.add_cleanup(lambda: trace.report(path))
