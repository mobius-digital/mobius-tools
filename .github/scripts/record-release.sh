#!/usr/bin/env bash
# Back office (2026-12-10): tell Locus a release went live, so Agency > Back office lists it with a Roll back button.
#   record-release.sh <worker name> <wrangler output file | version id> [kind]
# Reads "Current Version ID: <id>" from the wrangler output (or takes the version id as given, for a roll back). Never fails the job: a release that is live but not
# recorded shows up within the hour as "deployed by hand" through live-check.yml, which is loud enough.
set -u
target="$1"; out="$2"; kind="${3:-deploy}"
if [ -f "$out" ]; then version=$(grep -oE 'Current Version ID: [0-9a-f-]+' "$out" | tail -1 | awk '{print $4}'); else version="$out"; fi
if [ -z "$version" ] || [ -z "${BACKOFFICE_TOKEN:-}" ]; then
  echo "::notice::release not recorded for $target (version '${version:-none}', token ${BACKOFFICE_TOKEN:+set})"
  exit 0
fi
body=$(jq -n --arg t "$target" --arg v "$version" --arg c "${GITHUB_SHA:-}" \
  --arg m "$(git log -1 --pretty=%s 2>/dev/null | cut -c1-280)" --arg b "${RELEASE_BY:-${GITHUB_ACTOR:-}}" --arg k "$kind" \
  --arg u "${GITHUB_SERVER_URL:-}/${GITHUB_REPOSITORY:-}/actions/runs/${GITHUB_RUN_ID:-}" \
  '{target:$t, version_id:$v, commit:$c, message:$m, by:$b, kind:$k, run_url:$u}')
curl -fsS -m 20 -X POST -H "Authorization: Bearer $BACKOFFICE_TOKEN" -H 'Content-Type: application/json' \
  --data "$body" "${LOCUS_API:-https://mobius-account-health.mobius-digital.workers.dev}/api/backoffice/release" \
  && echo "recorded $target $version" || echo "::warning::could not record the release of $target"
exit 0
