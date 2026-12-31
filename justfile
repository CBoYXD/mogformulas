# MOGFORMULAS_ENV_FILE selects another env file (for example one outside the repository); COMPOSE_PROJECT_NAME
# is read by docker compose itself and overrides the project name in the compose files.
env_file := env_var_or_default("MOGFORMULAS_ENV_FILE", "config/.env")
env := "--env-file " + env_file
dc := "docker compose " + env
prod := "docker compose " + env + " -f docker-compose.prod.yml"

# List all commands
default:
    @just --list

# Generate the optional PostgreSQL tutor encryption setting without printing or replacing a secret
tutor-init:
    @sh scripts/deploy/tutor-init.sh "{{env_file}}"

# Start the dev stack (db, migrations, api, frontend)
up:
    {{dc}} up -d --build

# Stop the dev stack (data stays in the pgdata volume)
down:
    {{dc}} down

ps:
    {{dc}} ps --all

# Follow logs: `just logs api frontend`
logs *services:
    {{dc}} logs -f {{services}}

restart *services:
    {{dc}} restart {{services}}

# Shell in a container (default: api)
sh service="api":
    {{dc}} exec {{service}} sh

psql:
    {{dc}} exec db psql -U mogformulas -d mogformulas

migrate:
    {{dc}} run --rm migrate

# Create a migration from model changes: just revision "add something"
revision message:
    {{dc}} run --rm migrate alembic revision --autogenerate -m "{{message}}"

# Add a Python dependency: just uv-add httpx
uv-add *packages:
    {{dc}} run --rm --no-deps api uv add --no-sync {{packages}}

# Run the locked Python toolchain without the application database or compose env.
api-check:
    cd api && uv run --frozen ruff check . && uv run --frozen ruff format --check . && uv run --frozen mypy src

# Every test run creates and drops a random migrated database on a dedicated test server.
[positional-arguments]
api-test *args:
    sh scripts/check/postgres.sh sh -c 'cd api && exec uv run --frozen pytest "$@"' -- "$@"

# Docker-only alternative for the static checks
api-check-container:
    {{dc}} run --rm --no-deps api sh -c "ruff check . && ruff format --check . && mypy src"

# Frontend checks
front-check:
    cd frontend && bun run typecheck && bun run lint && bun test

# Production: check the settings, build, migrate, start, and wait until the services are healthy
deploy:
    sh scripts/deploy/preflight.sh "{{env_file}}"
    {{prod}} up -d --build --wait --wait-timeout 300
    {{prod}} ps --all

prod-ps:
    {{prod}} ps --all

# Stop production without removing volumes (never add -v here: it deletes the database and backups)
prod-down:
    {{prod}} down

prod-logs *services:
    {{prod}} logs -f {{services}}

# Real Chromium, Vite Preview, FastAPI and a fresh migrated PostgreSQL database.
[positional-arguments]
e2e *args:
    cd frontend && bun run tsc --project tsconfig.e2e.json --noEmit
    sh scripts/check/postgres.sh sh -c 'cd api && exec uv run --frozen python -m tests.browser "$@"' -- "$@"

# Run in a temporary source copy. Success requires three specific failures and three clean reruns.
mutations:
    sh scripts/check/postgres.sh sh -c 'cd api && exec uv run --frozen python -m tests.mutations'

# Trace actual SQL inside ASGI calls and execute instrumented frontend engine code.
coverage:
    sh scripts/check/postgres.sh sh -c 'cd api && uv run --frozen coverage run --branch --source=src -m pytest -q -p tests.sql_trace --sql-report=coverage/requests.json && uv run --frozen coverage json -o coverage/api.json'
    cd frontend && COVERAGE_FILE=coverage/engine.json bun scripts/test-inventory.mjs --run --preload ./scripts/engine-coverage.mjs --json coverage/inventory.json
    python3 scripts/check/coverage.py

# Load individual modules with the development server. Offline caching needs the built PWA.
[positional-arguments]
e2e-dev *args:
    E2E_VITE_MODE=dev just e2e "$@"

# Local manual preview, separate temporary accounts and no model stubs. Ctrl+C removes the database.
preview-test:
    sh scripts/check/postgres.sh sh -c 'cd api && exec uv run --frozen python -m tests.preview'
