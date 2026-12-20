"""Deliberately break three real behaviors in an isolated copy, then rerun the repaired copy."""

import os
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import NamedTuple

ROOT = Path(__file__).resolve().parents[2]


class Mutation(NamedTuple):
    case: str
    path: str
    old: str
    new: str
    failure: str


CASES = (
    Mutation(
        'learning',
        'frontend/src/services/storage.ts',
        'export async function saveSrs(srs: SrsMap, playerId?: string): Promise<void> {',
        'export async function saveSrs(srs: SrsMap, playerId?: string): Promise<void> { return;',
        'progress persisted in local',
    ),
    Mutation(
        'minute',
        'api/src/services/ratings/minute.py',
        'if len(row.choices) == data.index and remaining_ms(row, now) > 0:',
        'if remaining_ms(row, now) > 0:',
        'duplicate pick must keep the next prompt',
    ),
    Mutation(
        'duel',
        'api/src/services/ratings/service.py',
        'delta=delta, score=seat.score',
        'delta=0, score=seat.score',
        'winner rating must increase',
    ),
)


def copy_sources(dest: Path) -> None:
    exclude = shutil.ignore_patterns(
        '.env*',
        '*.log',
        'coverage',
        'test-results',
        'playwright-report',
        'dist',
        'dev-dist',
        '.venv',
        'node_modules',
        '__pycache__',
        '.*cache',
        '.coverage*',
    )
    for directory in ('api', 'frontend'):
        shutil.copytree(ROOT / directory, dest / directory, ignore=exclude)
    # Share the installed packages only. Every run gets a fresh Vite cache and test database.
    (dest / 'frontend/node_modules').symlink_to(ROOT / 'frontend/node_modules', target_is_directory=True)


def run(dest: Path, *cases: str, expect: str | None = None) -> None:
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PLAYWRIGHT_OUTPUT_DIR=str(dest / 'results'))
    env.pop('PYTHONPATH', None)
    env.pop('FORCE_COLOR', None)
    proc = subprocess.run(
        [sys.executable, '-m', 'tests.browser', *[name + '.e2e.ts' for name in cases]],
        env=env,
        cwd=dest / 'api',
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    if expect:
        if proc.returncode == 1 and f'Error: {expect}' in proc.stdout and '1 failed' in proc.stdout:
            print(f'{cases[0]} failed as intended ({expect})', flush=True)
            return
    elif proc.returncode == 0 and f'{len(cases)} passed' in proc.stdout:
        print('Restored sources, all controls passed', flush=True)
        return
    print(proc.stdout)
    raise SystemExit('Unexpected outcome. A crash or unrelated assertion does not count as detection.')


def main() -> None:
    with TemporaryDirectory(prefix='mog-mutations-') as tmp:
        root = Path(tmp)
        copy_sources(root)
        for case in CASES:
            target = root / case.path
            source = target.read_text()
            if source.count(case.old) != 1:
                raise SystemExit(f'{case.path} needs an updated mutation')
            try:
                target.write_text(source.replace(case.old, case.new))
                run(root, case.case, expect=case.failure)
            finally:
                target.write_text(source)
            assert target.read_text() == source
        run(root, *(case.case for case in CASES))


if __name__ == '__main__':
    main()
