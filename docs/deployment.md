# Deployment

Bloom has two remote environments, development and production ([ADR 0009](adr/0009-two-remote-environments.md)). CI deploys both from `main`, in one way only: the artifact built and checked by a full `verify` run. Nobody deploys from a developer machine or edits a Worker, D1 database or route in the dashboard as a release path. Production changes are audited by their workflow runs.

| Environment | GitHub environment | Worker       | Custom domain              | D1 database  | Deployed by                            |
| ----------- | ------------------ | ------------ | -------------------------- | ------------ | -------------------------------------- |
| development | `development`      | `bloom-dev`  | `bloom-dev.borakaraca.dev` | `bloom-dev`  | `deploy.yml`, on each runtime merge    |
| production  | `production`       | `bloom-prod` | `bloom.borakaraca.dev`     | `bloom-prod` | `promote.yml`, on an approved dispatch |

`apps/api/wrangler.jsonc` holds each environment's config under `env.dev` and `env.prod`: Worker name, `DB` bound to that environment's own D1 database, and `workers_dev: false` and `preview_urls: false`, so neither Worker answers on `*.workers.dev` or a preview URL. The custom domains are attached in the Cloudflare dashboard, not declared there: a declared domain makes Wrangler sync it on every deploy, which needs zone access the tokens do not have. Remote development is staging: it never receives real health fixtures or production destinations.

## The artifact

The deploy artifact is the Worker bundle (`apps/api/dist`) and the static assets (`apps/web/dist`) that `pnpm build`, inside `pnpm verify --job non-browser`, produced. Its hash is `scripts/artifact-hash.sh`: SHA-256 over the sorted list of each file's SHA-256. When a push deploys, `deploy.yml` calls `verify.yml` with `artifact: true`, and the `Full verify` job requires all three browser shards to pass before it runs the remaining verification steps, records the hash in its step summary and in `apps/artifact.sha256`, and uploads all three as the artifact `bloom-<sha>`, kept 90 days.

The hash is reproducible from the commit: every file in the artifact depends only on the source. Wrangler's dry run also writes `apps/api/dist/README.md` stamped with the build time, so the `apps/api` build deletes it. That file was never deployed. To check a recorded hash, check out its commit, run `pnpm install --frozen-lockfile && pnpm build && bash scripts/artifact-hash.sh` and compare the output with the run's step summary. `scripts/artifact-hash.test.ts` builds the Worker twice and the static assets twice, and fails if either pair differs. It runs in every local `pnpm verify` and on `main`, including the `verify` call that a deploy waits for. `vitest.config.ts` leaves it out of pull request runs, which deploy nothing.

A deploy downloads that artifact (GitHub checks its digest), recomputes the hash and refuses to continue unless it equals the hash the verify run recorded. It then uploads `apps/api/dist/index.js` with `wrangler deploy --no-bundle`, so Wrangler does not rebuild it, together with the downloaded assets. The Worker version is tagged with the commit's first 12 hex digits, and its message is `artifact sha256:<hash>`. Cloudflare limits a version tag to 25 characters, so the full SHA does not fit. Read a version back with `pnpm exec wrangler versions list --env <dev|prod>` from `apps/api`.

## Pipeline

**Development.** Each push to `main` runs `deploy`, which owns the push's one full verify. It first runs `pnpm deploy:guard push <before> <sha>` to decide whether the push deploys: a push whose every commit adds or edits only the Markdown that `pnpm verify:mode` allowlists ([verify modes](agents/verify-modes.md)) does not. Either way, and even when that decision fails, `deploy` then calls `verify.yml` in full, as the job `verify / Full verify`. When the push deploys and the call passes, the `Deploy to bloom-dev` job deploys that run's artifact through the `development` environment.

`pnpm issue:finish` and `pnpm pr:context` judge `main` by the `verify / Full verify` job alone, so a failed deploy turns the run red without counting as a failed verify. `Merge check` and closeout read only the pull request's own `verify` run.

No push cancels another push's verify, so every commit on `main` gets its own result. When merges overlap, the guard refuses the older push's deploy if a newer runtime commit is already on `main` ([ordering and locking](#ordering-and-locking)): that `deploy` run is red, and its verify still counts.

**Production.** A maintainer runs `promote` (Actions, Run workflow, on `main`) with the full SHA of a `main` commit that a `deploy` run already deployed to `bloom-dev`. Its `Find the bloom-dev artifact` job needs no environment. It finds the latest successful `deploy` run for that SHA whose `Deploy to bloom-dev` job succeeded, then reads the artifact's hash into its summary. The `Deploy to bloom-prod` job then waits for the `production` environment's required reviewer. After approval it downloads the same artifact from that run and deploys it. Nothing is rebuilt, so the hash in both runs' summaries and in both Worker versions' messages is the same.

### Ordering and locking

Each environment has one lock, the job concurrency group `deploy-development` or `deploy-production`, with `cancel-in-progress: false`. A running deploy is never cancelled, and two deploys to one environment never overlap. GitHub may replace a pending deploy with a newer one and does not guarantee first-in, first-out order.

Before any change, each deploy runs `pnpm deploy:guard current <sha> <main>` against current `main`, which it fetches from the API. The guard allows the commit only when it is an ancestor of `main` and every later commit adds or edits only allowlisted Markdown. A runtime change refuses the deploy, even one reverted later. So do a rename, a delete, a merge or empty commit, missing history and a failed comparison. A refused deploy names the **guard** stage and changes nothing.

The deploy then runs these stages in order (`scripts/deploy.sh`). A failed stage stops the later stages, and the log and step summary name it:

1. **preflight**: checks the configuration and the artifact hash. It refuses to change anything until the environment variable `DEPLOY_SETUP_CONFIRMED` is `true`.
2. **bookmark**: reads the D1 Time Travel bookmark of the environment's database and logs it with the SHA. This is the pre-migration bookmark.
3. **migrations**: `wrangler d1 migrations apply DB --remote` applies pending migrations from `apps/api/migrations`. Wrangler's ledger in D1 skips applied ones, and an empty folder reports "No migrations to apply".
4. **deploy**: uploads the Worker version and its static assets as one version.
5. **smoke**: an unauthenticated `GET https://<custom domain>/` must return 200 with the artifact's `index.html` within about a minute.

Migrations land before the version that needs them, so a backend change is live before the client that uses it. The Worker and its static assets ship together as one version.

## Setup

These steps are the maintainer's. The pipeline refuses to deploy until they are done and `DEPLOY_SETUP_CONFIRMED` is set.

- **Cloudflare tokens:** create one API token per environment with only Account, Workers Scripts, Edit and Account, D1, Edit on this account. Cloudflare scopes these permissions per account, not per Worker. The split gives separate rotation and audit, not isolation between the two Workers.
- **Custom domains:** in the Cloudflare dashboard, attach each environment's domain to its Worker under the Worker's domain settings. Do not add `routes` to `apps/api/wrangler.jsonc`. Deploys leave the attached domain alone, and smoke fails if it is missing.
- **`development` environment:** deploys only from `main` (deployment branch policy, selected branches, `main`), has no required reviewer, and holds the dev token as the environment secret `CLOUDFLARE_API_TOKEN` and the account ID as the variable `CLOUDFLARE_ACCOUNT_ID`.
- **`production` environment:** deploys only from `main`, has the maintainer as a required reviewer with self-review allowed, and holds the prod token as `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID`.
- **Google sign-in:** each Worker holds its own OAuth client as the secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (`wrangler secret put <name> --env <dev|prod>`). `apps/api/wrangler.jsonc` lists the names under `secrets.required`. The client's only redirect URI is `https://<custom domain>/api/auth/callback`.
- **No repository secrets:** `gh secret list` prints nothing. Pull-request workflows name no environment, and the main-only branch policy refuses any job that does.
- **Confirmation:** after checking an environment's branch policy, reviewers and token, set its variable `DEPLOY_SETUP_CONFIRMED` to `true`.

The first CI deploy to each environment replaces the placeholder Worker that #13 deployed by hand.

### Accounts

Who may sign in comes from one allowlist: a JSON file on the deployment administrator's machine, `{"dev":[...],"prod":[...]}`, kept outside the repository. After changing it, or after the first deploy that creates the `account` table, apply it from the repository root:

```sh
sql=$(mktemp)
pnpm --silent accounts:sql <allowlist file> <dev|prod> > "$sql"
(cd apps/api && pnpm exec wrangler d1 execute DB --env <dev|prod> --remote --file "$sql")
rm "$sql"
```

An address outside the list is disabled, not deleted: its sessions stop working at once, and restoring the address restores the same account but ends its earlier sessions, so the person signs in again. Until an environment's list is applied, every sign-in there is refused.

### Diagnosing a failed run

```sh
scripts/gh.sh run list --workflow deploy.yml --limit 5
scripts/gh.sh run list --workflow promote.yml --limit 5
scripts/gh.sh run view <run-id> --log-failed
```

- **verify failed** (`verify / Full verify`): a code failure on that commit. Nothing was deployed. Fix `main` forward.
- **guard:** a newer runtime commit is on `main`, or history could not be read. Nothing changed. The newer commit's own `deploy` run carries its changes.
- **preflight:** missing configuration, `DEPLOY_SETUP_CONFIRMED` not `true`, or an artifact whose hash does not match. Nothing changed.
- **bookmark:** the token cannot read the database, or Cloudflare returned no valid bookmark. Nothing changed.
- **migrations:** some migrations may have applied. The previous Worker version still serves, so check that it runs on the new schema. See Failure and recovery.
- **deploy:** migrations have applied. The previous version still serves unless the log shows `Uploaded bloom-<env>`; after that line the new version is probably live, though smoke did not run.
- **smoke:** the new version is live. Check what the custom domain serves before acting.

Agents diagnose a failed run and fix it with a new commit. Reruns, dispatches and manual recovery are the maintainer's.

## Failure and recovery

Do not infer a rollback from a failed run. Read its SHA and stage first.

- **Rerun:** while the failed commit is still the newest runtime commit on `main`, use **Re-run all jobs**. The rerun repeats verification and every stage, the guard included. Wrangler skips applied migrations. A rerun of a superseded commit is refused by the guard, so deploy or promote the newer commit instead.
- **Roll back the Worker version and its static assets together:** they are one version, so a rollback restores both. With the environment's token, from `apps/api`, run `pnpm exec wrangler versions list --env <dev|prod>` to find the earlier version by its tag and message. Then run `pnpm exec wrangler rollback <version-id> --env <dev|prod> --message "<reason>"`. A rollback does not touch D1.
- **D1 migration compatibility:** a released migration is immutable. Fix forward with a new migration, never by editing an applied one; `pnpm commit:check` fails a PR that edits, renames or deletes a merged one. Old code must never run on newer data. Roll a Worker back past a migration only when that older version is known to read and write the migrated schema correctly. Otherwise, repair forward with a new commit through the pipeline.
- **Restore a bad migration from the pre-migration bookmark:** find the bookmark that the failed or offending run logged in its **bookmark** stage. First stop writes: hold deploys and promotions, and keep reminder processing and other writers off the database. A restore replaces the whole database, migration ledger included, and discards every write after the bookmark. It is not a selective undo, so review that loss before you run it. Time Travel keeps restore points for 30 days on Workers Paid (7 on Free), and recording a bookmark does not extend that window. Then run `pnpm exec wrangler d1 time-travel restore DB --env <dev|prod> --bookmark '<bookmark>'` from `apps/api`. Afterwards, check that the serving Worker version is compatible with the restored schema, or roll the Worker back to the version that ran on it, before resuming writes.
