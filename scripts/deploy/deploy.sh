#!/bin/sh
# Production update from the current checkout, started by scripts/deploy/ci-entry.sh after a push to main:
#
#   preflight -> build -> database dump -> migrate and restart -> health check over HTTPS
#
# Until the restart the running site is untouched, so a failed build or dump changes nothing. When the new version does
# not become healthy, the previous API and frontend images are started again. Migrations are not reverted:
# the dump from step 3 is the way back if one damaged data (see `backup.sh restore`).
set -eu

cd "$(dirname "$0")/../.."
env_file=config/.env
dumps=${MOGFORMULAS_DUMP_DIR:-$HOME/mogformulas-pre-deploy}
kept_dumps=10

# Build attestations carry timestamps: without them an unchanged service keeps its image and is not restarted.
export BUILDX_NO_DEFAULT_ATTESTATIONS=1

log() {
	printf '%s deploy: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

compose() {
	docker compose --env-file "$env_file" -f docker-compose.prod.yml "$@"
}

healthy() {
	site=$(grep -E '^SITE_ADDRESS=' "$env_file" | tail -n 1 | cut -d= -f2)
	for path in /api/health /; do
		curl -fsS --retry 6 --retry-delay 3 --retry-all-errors --max-time 10 -o /dev/null "https://$site$path" || return 1
	done
}

# Caddy and backup mount single files. Git replaces a changed file, and the container keeps reading the old one.
refresh_mount() {
	if ! compose exec -T "$1" cat "$3" 2>/dev/null | cmp -s - "$2"; then
		log "$2 changed: recreating $1"
		compose up -d --no-deps --force-recreate --wait --wait-timeout 60 "$1"
	fi
}

start() {
	compose up -d --no-build --remove-orphans --wait --wait-timeout 300 &&
		refresh_mount caddy Caddyfile /etc/caddy/Caddyfile &&
		refresh_mount backup scripts/deploy/backup.sh /opt/mogformulas/backup.sh &&
		healthy
}

log "commit $(git log -1 --format='%h %s')"
sh scripts/deploy/preflight.sh "$env_file"
compose config --quiet
# A broken Caddyfile would take the site down, and going back to the previous images would not repair it.
compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1 || {
	log "FAILED: the Caddyfile is not valid; the site still runs the previous version"
	exit 1
}

for name in api frontend; do
	if docker image inspect "mogformulas-$name:latest" >/dev/null 2>&1; then
		docker tag "mogformulas-$name:latest" "mogformulas-$name:previous"
	fi
done
restore_tags() {
	for name in api frontend; do
		docker tag "mogformulas-$name:previous" "mogformulas-$name:latest" || return 1
	done
}

log "building images"
if ! compose build api frontend; then
	restore_tags || true
	log "FAILED: build; the site still runs the previous version"
	exit 1
fi

if [ -n "$(compose ps --quiet --status running db)" ]; then
	(
		umask 077
		mkdir -p "$dumps"
		file=$dumps/$(date -u +%Y%m%dT%H%M%SZ).dump
		compose exec -T db pg_dump -Fc -U mogformulas mogformulas >"$file.partial" && [ -s "$file.partial" ] &&
			mv "$file.partial" "$file"
	) || {
		rm -f "$dumps"/*.partial
		restore_tags || true
		log "FAILED: database dump; the site still runs the previous version"
		exit 1
	}
	find "$dumps" -maxdepth 1 -type f -name '*.dump' | sort -r | tail -n "+$((kept_dumps + 1))" |
		while IFS= read -r old; do rm -f -- "$old"; done
	log "database dumped to $dumps"
fi

log "migrating and restarting"
if ! start; then
	compose ps --all || true
	compose logs --no-color --tail 60 migrate api frontend caddy || true
	log "the new version is not healthy: starting the previous images"
	# Without dependencies: the older migrate image does not know a newer database revision.
	if restore_tags && compose up -d --no-build --no-deps --wait --wait-timeout 120 api frontend && healthy; then
		log "FAILED: the previous version is running again"
	else
		log "FAILED: the previous version did not start either, check the server"
	fi
	exit 1
fi

docker image prune --force >/dev/null || true
log "ok: $(git rev-parse --short HEAD) is live"
