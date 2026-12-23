#!/bin/bash
# The only command the GitHub Actions key may run on the production server (forced command in authorized_keys):
#
#   restrict,command="/usr/local/bin/mogformulas-deploy" ssh-ed25519 AAAA... mogformulas-github-actions
#
# The client sends `deploy <40-hex commit>`. Anything else is refused, so the key gives no shell, file copy or
# port forwarding. The commit must already be on origin/main and may only move the checkout forward.
#
# Installed as root, outside the checkout. After editing, reinstall it by hand:
#   sudo install -o root -g root -m 0755 scripts/deploy/ci-entry.sh /usr/local/bin/mogformulas-deploy
set -euo pipefail

readonly CHECKOUT=/home/ubuntu/mogformulas
readonly LOGS=/home/ubuntu/mogformulas-deploy-logs
readonly KEPT_LOGS=20

die() {
	printf 'deploy: %s\n' "$*" >&2
	exit 1
}

run() {
	local commit=$1 head
	cd "$CHECKOUT"
	exec 9>"$LOGS/.lock"
	flock -w 1200 9 || die "another deploy has been running for over 20 minutes"

	[[ "$(git branch --show-current)" == main ]] || die "the server checkout is not on main"
	git diff --quiet HEAD || die "the server checkout has local edits"
	git fetch --quiet --prune origin main
	git merge-base --is-ancestor "$commit" origin/main 2>/dev/null || die "the commit is not on origin/main"
	head=$(git rev-parse HEAD)
	if [[ "$commit" != "$head" ]] && git merge-base --is-ancestor "$commit" "$head"; then
		printf 'deploy: %s is older than the deployed %s, nothing to do\n' "${commit:0:7}" "${head:0:7}"
		return 0
	fi
	git merge --quiet --ff-only "$commit" || die "the server checkout has diverged from main"
	# A child process, not exec: this shell keeps the lock until the deploy has finished.
	sh scripts/deploy/deploy.sh
}

if [[ "${1:-}" == --run ]]; then
	run "$2"
	exit
fi

[[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^deploy\ ([0-9a-f]{40})$ ]] || die "only 'deploy <full commit sha>' is allowed"
commit=${BASH_REMATCH[1]}

umask 077
mkdir -p "$LOGS"
find "$LOGS" -maxdepth 1 -type f -name '*.log' -printf '%f\n' | sort -r | tail -n "+$KEPT_LOGS" |
	while IFS= read -r old; do rm -f -- "$LOGS/$old"; done

# Its own session: a dropped SSH connection stops the log stream, never the deploy.
log=$LOGS/$(date -u +%Y%m%dT%H%M%SZ)-${commit:0:7}-$$.log
: >"$log"
setsid --wait nohup "$0" --run "$commit" >"$log" 2>&1 </dev/null &
pid=$!
tail -n +1 -f --pid="$pid" "$log" || true
wait "$pid"
