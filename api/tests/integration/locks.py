"""Synchronize races at the PostgreSQL lock, independent of event loop speed."""

import asyncio
import time

import psycopg
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def wait_for_blocked_requests(holder: AsyncSession, count: int = 1) -> None:
    """Only count backends actually blocked on a lock owned by this transaction."""
    waiting = text(
        'SELECT count(DISTINCT pid) FROM pg_locks '
        'WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))'
    )
    async with asyncio.timeout(10):
        while await holder.scalar(waiting) != count:  # noqa: ASYNC110 - the signal is a PostgreSQL lock
            await asyncio.sleep(0.01)


def wait_for_write_lock(holder: psycopg.Connection, table: str) -> None:
    """Observe the pending write on this table, rather than guessing when a socket dispatch ran."""
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        if holder.execute(
            'SELECT 1 FROM pg_locks '
            "WHERE NOT granted AND relation = to_regclass(%s) AND mode = 'RowExclusiveLock' "
            'AND pg_backend_pid() = ANY(pg_blocking_pids(pid))',
            (table,),
        ).fetchone():
            return
        time.sleep(0.01)
    raise AssertionError(f'No blocked PostgreSQL write to {table}')
