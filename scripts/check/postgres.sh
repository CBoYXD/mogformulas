#!/bin/sh
# Use only an explicit test server or a dedicated, short-lived database container.
set -eu
private="${MOG_TEST_NET:-}"
if [ "$private" != private ] && [ -n "${TEST_DATABASE_URL:-}" ]; then
  exec "$@"
fi

container=
directory=
cleanup() {
  if [ -n "$container" ]; then docker stop "$container" >/dev/null; fi
  if [ -n "$directory" ]; then rmdir "$directory/socket" "$directory"; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

if [ "$private" = private ]; then
  # A busy Docker host may create and remove network interfaces while Chromium
  # is loading hundreds of Vite modules. Keep only loopback inside the test.
  command -v ip >/dev/null
  command -v unshare >/dev/null
  directory=$(mktemp -d /tmp/mog-postgres.XXXXXXXX)
  mkdir "$directory/socket"
  container=$(docker run --rm -d --network none -e POSTGRES_PASSWORD=test \
    --mount "type=bind,src=$directory/socket,dst=/var/run/postgresql" postgres:17-alpine)
  export TEST_DATABASE_URL="postgresql+psycopg://postgres:test@/postgres?host=$directory/socket"
else
  container=$(docker run --rm -d -e POSTGRES_PASSWORD=test -p 127.0.0.1::5432 postgres:17-alpine)
  port=$(docker port "$container" 5432/tcp | head -1 | cut -d: -f2)
  export TEST_DATABASE_URL="postgresql+psycopg://postgres:test@127.0.0.1:$port/postgres"
fi
i=0
until docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null; do
  i=$((i+1))
  if [ "$i" -gt 60 ]; then echo "PostgreSQL did not start" >&2; exit 1; fi
  sleep 1
done
if [ "$private" = private ]; then
  unshare --user --map-root-user --net sh -ec 'ip link set lo up; exec "$@"' -- "$@"
else
  "$@"
fi
