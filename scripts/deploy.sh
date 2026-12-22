#!/usr/bin/env bash
# Deploys the downloaded, verified artifact to one remote environment in ordered stages:
# preflight, bookmark, migrations, deploy, smoke (docs/deployment.md). Run only by the deploy and
# promote workflows, after scripts/deploy-guard.ts accepted DEPLOY_SHA against current main.
set -Eeuo pipefail
export CI=true WRANGLER_HIDE_BANNER=true WRANGLER_SEND_METRICS=false
export pnpm_config_verify_deps_before_run=false

stage=preflight
summary() {
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"; fi
}
report_failure() {
  printf 'Deploy %s to %s failed at %s. Stop; follow docs/deployment.md recovery.\n' \
    "${DEPLOY_SHA:-unknown}" "${worker:-unknown}" "$stage" >&2
  summary "Deploy \`${DEPLOY_SHA:-unknown}\` to \`${worker:-unknown}\` failed at **${stage}**. Later stages did not run. Recovery: docs/deployment.md, under Failure and recovery."
}
trap report_failure ERR

case "${DEPLOY_ENV:-}" in
  dev) worker=bloom-dev domain=bloom-dev.borakaraca.dev ;;
  prod) worker=bloom-prod domain=bloom.borakaraca.dev ;;
  *)
    printf 'DEPLOY_ENV must be dev or prod, not %s\n' "${DEPLOY_ENV:-unset}" >&2
    false
    ;;
esac
for name in DEPLOY_SHA ARTIFACT_HASH CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID; do
  if [[ -z "${!name:-}" ]]; then
    printf 'Missing deploy configuration: %s\n' "$name" >&2
    false
  fi
done
if [[ "${DEPLOY_SETUP_CONFIRMED:-}" != true ]]; then
  printf 'DEPLOY_SETUP_CONFIRMED is not true for this environment: nothing was changed.\n' >&2
  false
fi
[[ "$DEPLOY_SHA" =~ ^[0-9a-f]{40}$ ]] || false
[[ "$(git rev-parse HEAD)" == "$DEPLOY_SHA" ]] || false
[[ "$ARTIFACT_HASH" =~ ^[0-9a-f]{64}$ ]] || false
recorded=$(< apps/artifact.sha256)
computed=$(bash scripts/artifact-hash.sh)
printf 'Deploy %s to %s: artifact sha256 recorded %s, computed %s\n' "$DEPLOY_SHA" "$worker" "$recorded" "$computed"
if [[ "$recorded" != "$ARTIFACT_HASH" || "$computed" != "$ARTIFACT_HASH" ]]; then
  printf 'The downloaded artifact does not match the verified hash %s\n' "$ARTIFACT_HASH" >&2
  false
fi
cd apps/api
[[ -f dist/index.js && -f ../web/dist/index.html ]] || false

stage=bookmark
printf 'Deploy %s to %s: bookmark\n' "$DEPLOY_SHA" "$worker"
bookmark=$(pnpm exec wrangler d1 time-travel info DB --env "$DEPLOY_ENV" --json | node -e '
const fs = require("node:fs");
try {
  const { bookmark } = JSON.parse(fs.readFileSync(0, "utf8"));
  if (typeof bookmark !== "string" || !/^[a-fA-F0-9]+(?:-[a-fA-F0-9]+)+$/.test(bookmark)) throw new Error();
  process.stdout.write(bookmark);
} catch {
  console.error("Could not read a valid D1 Time Travel bookmark.");
  process.exit(1);
}
')
printf 'Deploy %s to %s: pre-migration D1 Time Travel bookmark %s\n' "$DEPLOY_SHA" "$worker" "$bookmark"
summary "Deploy \`$DEPLOY_SHA\` to \`$worker\`: pre-migration D1 Time Travel bookmark \`$bookmark\`."

stage=migrations
printf 'Deploy %s to %s: migrations\n' "$DEPLOY_SHA" "$worker"
pnpm exec wrangler d1 migrations apply DB --env "$DEPLOY_ENV" --remote

stage=deploy
tag=${DEPLOY_SHA:0:12}
printf 'Deploy %s to %s: deploy, tag %s, artifact sha256:%s\n' "$DEPLOY_SHA" "$worker" "$tag" "$ARTIFACT_HASH"
pnpm exec wrangler deploy dist/index.js --no-bundle --env "$DEPLOY_ENV" \
  --tag "$tag" --message "artifact sha256:$ARTIFACT_HASH"

stage=smoke
printf 'Deploy %s to %s: smoke https://%s/\n' "$DEPLOY_SHA" "$worker" "$domain"
expected=$(shasum -a 256 ../web/dist/index.html | cut -d ' ' -f 1)
page=$(mktemp)
trap 'rm -f "$page"' EXIT
served=
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  status=$(curl --silent --show-error --proto '=https' --max-redirs 0 --connect-timeout 10 \
    --max-time 30 --output "$page" --write-out '%{http_code}' "https://$domain/" || true)
  served=$(shasum -a 256 "$page" | cut -d ' ' -f 1)
  if [[ "$status" == 200 && "$served" == "$expected" ]]; then break; fi
  printf 'Smoke attempt %s: HTTP %s, index.html sha256 %s, expected %s\n' "$attempt" "$status" "$served" "$expected"
  served=
  sleep 6
done
if [[ -z "$served" ]]; then
  printf 'https://%s/ did not serve the deployed index.html\n' "$domain" >&2
  false
fi

printf 'Deploy %s to %s succeeded: artifact sha256:%s, version tag %s\n' "$DEPLOY_SHA" "$worker" "$ARTIFACT_HASH" "$tag"
summary "Deploy \`$DEPLOY_SHA\` to \`$worker\` passed preflight, bookmark, migrations, deploy and smoke. Artifact sha256 \`$ARTIFACT_HASH\`, version tag \`$tag\`, https://$domain/ serves the artifact's index.html."
