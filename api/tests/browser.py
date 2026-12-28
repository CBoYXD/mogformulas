"""Playwright with a real application stack."""

import os
import subprocess
import sys

from tests.web_stack import FRONTEND, stack


def run() -> int:
    mode = os.environ.get('E2E_VITE_MODE', 'preview')
    with stack(mode, test_tutor=True) as (base, db):
        tests = ['node', 'node_modules/@playwright/test/cli.js', 'test', *sys.argv[1:]]
        harness = dict(os.environ, E2E_URL=base, E2E_DB=db, E2E_PYTHON=sys.executable, E2E_VITE_MODE=mode)
        for key in ('DATABASE_URL', 'TEST_DATABASE_URL', 'NO_COLOR'):
            harness.pop(key, None)
        return subprocess.run(tests, cwd=FRONTEND, env=harness).returncode


if __name__ == '__main__':
    raise SystemExit(run())
