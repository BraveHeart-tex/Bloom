# Verification

`pnpm verify` is the single verification entry point; the README lists its steps. CI runs the
same `pnpm verify` in the `verify` workflow on every pull request and every push to `main`.
Work lands only through a pull request that the Mergify merge queue squash-merges
([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)): the `main` ruleset
rejects a direct push and requires `Merge check`, so a change is checked before it lands.

## Validation order

1. **While iterating**, run the fastest checks that cover the change:

   ```sh
   pnpm test:related <changed source files>
   pnpm lint:changed "$base"
   pnpm typecheck
   ```

   `test:related` skips the `tooling` project; run a recipe's own test file directly
   (`pnpm exec vitest run --project tooling scripts/<recipe>.test.ts`) when changing recipes.
   These are iteration aids, never the gate.

2. **Before every push**, run `pnpm verify` on the final tree, with no edits in progress, and
   push only on exit 0. An environment blocker is not a pass: report the blocked check and do
   not push. Check the branch's commit messages with `pnpm commit:check origin/main HEAD`.

3. **Push the branch** and open or update its pull request ([handoff](#handoff)). Never push
   to `main`: the ruleset rejects it.

4. **Wait for the PR's checks** with one background `pnpm pr:wait <n>` from the PR's branch
   and act on its `result` ([handoff](#handoff) step 4).

5. **After the merge**, the queue's squash commit runs `verify` and `commit-metadata` on
   `main`. Find them with
   `gh run list --workflow verify --commit "$sha" --json databaseId,conclusion`. A newer merge
   cancels an older commit's in-progress `verify` run; rerun a cancelled run with
   `gh run rerun <run>` before finishing its issue. A red run on `main` is fixed forward first,
   with a new PR. History is never rewritten: no force push, no `--no-verify`.

## Guardrail changes

A guardrail is a file or setting that decides whether a change passes. `Merge check` cannot
judge an edit to the check itself, so the maintainer reviews it in the session too:

- `eslint.config.js` and the rules it loads from `scripts/eslint/`
- `knip.json`
- `commitlint.config.ts`
- `.github/workflows/`
- `allowBuilds` in `pnpm-workspace.yaml`
- `scripts/seeds/`
- the guardrail tests: `scripts/bundle-check.test.ts`, `scripts/commit-check.test.ts`,
  `scripts/commitlint.test.ts`, `scripts/dependency-policy.test.ts`,
  `scripts/eslint-boundaries.test.ts`, `scripts/eslint-no-comments.test.ts`,
  `scripts/merge-check.test.ts` and `scripts/verify-seeds.test.ts`
- `.mergify.yml`
- the `main` ruleset (id 30151075), which requires a pull request and `Merge check`, rejects
  deletion and non-fast-forward pushes and requires linear history

Before pushing a commit that touches any of these, show the maintainer its exact diff
(`git show --stat HEAD` and `git show HEAD -- <guardrail paths>`) and push only after they
approve that diff in the session. A ruleset change is shown as the `gh api` call and payload
and made only after the same approval. A later edit to the commit needs a fresh approval. The
commit's message and evidence say why the guardrail changed. No local hook stands in for this
review or for the ruleset.

## Handoff

1. **Branch** from current `origin/main`, never work on `main`. Commit per
   [commits](commits.md).
2. **Describe the PR.** Its title is the squash commit header, `type(#n): subject` in at most
   92 characters. A PR that completes an issue carries exactly one
   `Complete Bloom issue: #<n>` line and an `## Evidence` section whose `Head commit:` names the
   local HEAD and links the evidence comments. Validate it before creating:
   `pnpm pr:evidence --title "<type(#n): subject>" --body-file <path>` (sets Status In Review).
3. **Open it as a draft**: push the branch, then
   `gh pr create --draft --base main --title "<type(#n): subject>" --body-file <path>`.
4. **Wait** with `pnpm pr:wait <n>` in the background and act on its `result`: `passed` hands
   off, unless `mergeState` is `BEHIND`; `failed` means fix and push; `conflict` or `BEHIND`
   means rebase on `origin/main` and push; `head-changed` means push or pull, then wait again.
   After each push run `pnpm pr:evidence-head <n>` before waiting again. While checks run, edit
   the description only for evidence.
5. **Hand off** once `Merge check` is green on the current head and the evidence names that
   head: report the PR link, each criterion's evidence and anything unverified.
6. **The maintainer marks the PR ready for review**; no approval is required. Mergify queues a
   ready PR to `main` without the `do-not-merge` label, and squash-merges it once `Merge check`
   is green. A push, a return to draft or that label takes the PR out of the queue.
7. **Close the issue** through `pnpm issue:finish` on the merged commit
   ([closing](tickets.md#closing)), until closeout on merge
   ([#95](https://github.com/BraveHeart-tex/Bloom/issues/95)) replaces it.

The PR's checks: `verify` runs `pnpm verify` on each push and a newer push cancels the older
head's run; `commit-metadata` checks the commits, the description and the title, and its
`Merge check` job passes only when that check and the `verify` run for the PR's exact head both
succeeded (`pnpm merge:check`). Editing the title or description reruns only
`commit-metadata`, never `verify`. `Merge check` reads the runs with the default token's
`actions: read` and fails when no `verify` run appears within 10 minutes or one has not
finished after 40.

Mergify tests a queued PR through its own draft on a `mergify/merge-queue/` branch. There the
metadata check passes without validation (`pnpm commit:check --event-file`), because the
queued PR's own `Merge check` validated the metadata `main` receives, while `verify` and
`Merge check` run as on any PR. An edit to that draft runs in its own concurrency group and
skips both `commit-metadata` jobs, so it neither cancels the queue's gate nor publishes a
skipped `Merge check`.

## Evidence` section whose `Head commit:` names the local HEAD and links the evidence
   comments. Validate it before creating:
   `pnpm pr:evidence --title "<type(#n): subject>" --body-file <path>` (sets Status In Review).
2. `gh pr create --base main --title "<type(#n): subject>" --body-file <path>`.
3. The PR's checks: `verify` runs `pnpm verify` on each push and a newer push cancels the
   older head's run; `commit-metadata` checks the commits, the description and the title, and
   its `Merge check` job passes only when that check and the `verify` run for the PR's exact
   head both succeeded (`pnpm merge:check`). Editing the title or description reruns only
   `commit-metadata`, never `verify`. `Merge check` reads the runs with the default token's
   `actions: read` and fails when no `verify` run appears within 10 minutes or one has not
   finished after 40.
4. From the PR's branch, run `pnpm pr:wait <n>` in the background and act on its `result`:
   `passed` hands off; `failed` means fix and push; `conflict` means rebase on `origin/main`
   and push; `head-changed` means push or pull, then wait again. After each push run
   `pnpm pr:evidence-head <n>` before waiting again.
5. The maintainer merges. The issue still closes through `pnpm issue:finish` on the merged
   commit.

## Evidence

Evidence is an issue comment, never a file in the repository: format, gate links and the
content rule are in [evidence](evidence.md). `pnpm issue:finish` records the merged commit and
its `verify` run; post further entries with `pnpm evidence:post`, adding `--gate <G> --item <n>`
when a check counts toward a validation gate. Record a failed or blocked check explicitly: it
keeps the work open.
