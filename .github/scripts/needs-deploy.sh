#!/usr/bin/env bash
# Before the deploy (runs on the GitHub runner): does this commit change anything production uses?
# Writes needed=true|false to $GITHUB_OUTPUT. The deploy job of checks.yml runs only when it is true.
#
# The commit is compared with the LAST DEPLOYED one, not with the previous push: code whose deploy failed or was
# superseded is still waiting, and a later test-only push must take it along. Every doubt means a deploy: a manual
# or repeated run, no earlier deploy, a last deploy that did not succeed, or a base outside this history.
#
# Needs: a full checkout, GH_TOKEN with deployments:read, GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_EVENT_NAME,
# GITHUB_RUN_ATTEMPT. Test: .github/scripts/test-needs-deploy.sh.
set -euo pipefail

finish() {
    echo "needed=$1" >> "${GITHUB_OUTPUT:-/dev/stdout}"
    echo "$2" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
    exit 0
}

# Only paths listed here are known not to reach production; a new, unknown path is deployed.
inert() {
    case "$1" in
        frontend/public/*) return 1 ;; # Served as is, whatever the extension.
        *.md | docs/* | .github/* | justfile | .gitignore) return 0 ;;
        *.test.ts | *.test.tsx | frontend/e2e/* | api/tests/* | api/conftest.py) return 0 ;;
        frontend/playwright.config.ts | frontend/tsconfig.e2e.json | frontend/scripts/* | scripts/check/*) return 0 ;;
        *) return 1 ;;
    esac
}

[[ "${GITHUB_EVENT_NAME}" == push ]] || finish true "Deploying: started manually."
[[ "${GITHUB_RUN_ATTEMPT:-1}" == 1 ]] || finish true "Deploying: this run was repeated by hand."

deployments="repos/${GITHUB_REPOSITORY}/deployments"
last="$(gh api "${deployments}?environment=production&per_page=1" --jq '.[0] // empty | "\(.id) \(.sha)"')" \
    || finish true "Deploying: could not read the last deployment."
[[ -n "${last}" ]] || finish true "Deploying: nothing has been deployed yet."
read -r id base <<< "${last}"
state="$(gh api "${deployments}/${id}/statuses?per_page=1" --jq '.[0].state // empty')" \
    || finish true "Deploying: could not read the state of the last deployment."
[[ "${state}" == success ]] || finish true "Deploying: the last deploy (${base:0:7}) ended as '${state:-unknown}'."
git merge-base --is-ancestor "${base}" "${GITHUB_SHA}" 2> /dev/null \
    || finish true "Deploying: the deployed commit ${base:0:7} is not in this history."

# --no-renames lists both sides of a move, so a source file moved into tests still counts.
changes="$(mktemp)"
trap 'rm -f "${changes}"' EXIT
git diff --name-only --no-renames -z "${base}" "${GITHUB_SHA}" > "${changes}"
while IFS= read -r -d '' file; do
    inert "${file}" || finish true "Deploying: ${file} changed since ${base:0:7}."
done < "${changes}"
finish false "Deploy skipped: only tests, docs or tooling changed since the deployed commit ${base:0:7}."
