#!/usr/bin/env bash
# Checks needs-deploy.sh on a throwaway repository with a stand-in for `gh`.
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/needs-deploy.sh"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir "${work}/bin" "${work}/repo"
cat > "${work}/bin/gh" <<'STUB'
#!/usr/bin/env bash
[[ "${STATE}" != api-error ]] || exit 1
case "$2" in
    */statuses*) echo "${STATE}" ;;
    *) [[ -z "${BASE}" ]] || echo "1 ${BASE}" ;;
esac
STUB
chmod +x "${work}/bin/gh"
export PATH="${work}/bin:${PATH}" GITHUB_REPOSITORY=owner/name GITHUB_STEP_SUMMARY=/dev/null
cd "${work}/repo"
git init -q
git config user.name test
git config user.email test@example.com
git config commit.gpgsign false

commit() {
    local file
    for file in "$@"; do
        mkdir -p "$(dirname "${file}")"
        echo "${RANDOM}${RANDOM}" >> "${file}"
    done
    git add -A
    git commit -qm change
    git rev-parse HEAD
}

failed=0
# expect <needed> <title> <base> <state> <event> <attempt>, for the current HEAD
expect() {
    local output="${work}/output" got
    : > "${output}"
    BASE="$3" STATE="$4" GITHUB_EVENT_NAME="$5" GITHUB_RUN_ATTEMPT="$6" GITHUB_SHA="$(git rev-parse HEAD)" \
        GITHUB_OUTPUT="${output}" bash "${script}" > /dev/null
    got="$(cat "${output}")"
    if [[ "${got}" == "needed=$1" ]]; then echo "ok: $2"; else
        echo "FAILED: $2 (got '${got}')"
        failed=1
    fi
}

start="$(commit api/src/main.py)"
tests="$(commit frontend/e2e/duel.e2e.ts api/tests/unit/test_a.py frontend/src/engine/a.test.ts frontend/src/components/b.test.tsx \
    frontend/scripts/test-inventory-cases.mjs scripts/check/coverage.py .github/workflows/checks.yml 'docs/план.md' README.md)"
expect false 'tests and docs only' "${start}" success push 1
expect true 'started manually' "${start}" success workflow_dispatch 1
expect true 'run repeated by hand' "${start}" success push 2
expect true 'last deploy failed' "${start}" failure push 1
expect true 'nothing deployed yet' '' success push 1
expect true 'GitHub API unavailable' "${start}" api-error push 1
expect true 'deployed commit is unknown here' 0123456789012345678901234567890123456789 success push 1

code="$(commit frontend/src/engine/format.ts)"
expect true 'application code' "${tests}" success push 1
commit frontend/e2e/duel.e2e.ts > /dev/null
expect false 'tests after deployed code' "${code}" success push 1
expect true 'tests after code that was never deployed' "${tests}" success push 1

for file in Caddyfile docker-compose.prod.yml scripts/deploy/deploy.sh api/uv.lock frontend/package.json \
    frontend/public/guide.md frontend/src/engine/fixtures/a.json new-file; do
    before="$(git rev-parse HEAD)"
    commit "${file}" > /dev/null
    expect true "${file}" "${before}" success push 1
done

before="$(git rev-parse HEAD)"
git mv api/src/main.py api/tests/main.py
git commit -qm move
expect true 'source moved into tests' "${before}" success push 1
exit "${failed}"
