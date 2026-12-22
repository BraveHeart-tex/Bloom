# Verification

`pnpm verify` is the single verification entry point; the README lists its steps. CI runs the
same `pnpm verify` in the `verify` workflow on every push to `main`. Work lands by direct push
to `main` ([ADR 0008](../adr/0008-direct-push-to-main.md)), so nothing blocks a commit before it
lands: verify-before-push is the gate, and a red `main` is fixed forward.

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
   not push.

3. **Push** to `main` with a plain `git push origin main`. When it is rejected because `main`
   moved, `git pull --rebase origin main`, run `pnpm verify` again, then push. Before pushing,
   check unpushed commit messages with `pnpm commit:check origin/main HEAD`.

4. **Wait for CI** on the pushed commit with one background command:

   ```sh
   sha=$(git rev-parse HEAD)
   run=$(gh run list --workflow verify --commit "$sha" --json databaseId --jq '.[0].databaseId')
   gh run watch "$run" --exit-status
   ```

   An empty `run` means GitHub has not created the run yet; list again. `commit-metadata`
   runs on the same push; check it with `gh run list --workflow commit-metadata --commit "$sha"`.
   A newer push to `main` cancels the older commit's in-progress `verify` run, so a cancelled
   run means a later push superseded it: wait on the `verify` run of the newest pushed commit,
   which checks the whole tree.

5. **Act on the result.** Green: finish the issue ([closing](tickets.md#closing)). Red: read
   `gh run view "$run" --log-failed`, fix forward with a new commit, and repeat from step 2
   before any other work is pushed. History is never rewritten: no force push, no
   `--no-verify`.

## Guardrail changes

A guardrail is a file or setting that decides whether a change passes. Nothing on the server
blocks an edit to one, so the maintainer reviews it in the session instead:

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
- the `main` ruleset (id 30151075), which rejects deletion and non-fast-forward pushes and
  requires linear history

Before pushing a commit that touches any of these, show the maintainer its exact diff
(`git show --stat HEAD` and `git show HEAD -- <guardrail paths>`) and push only after they
approve that diff in the session. A ruleset change is shown as the `gh api` call and payload
and made only after the same approval. A later edit to the commit needs a fresh approval. The
commit's message and evidence say why the guardrail changed. No local hook stands in for this
review or for the ruleset.

## Pull requests, on request

When the maintainer asks for a PR for a change, work on a branch from current `origin/main`
and use the PR recipes:

1. Write the description with exactly one `Complete Bloom issue: #<n>` line and an
   `## Evidence` section whose `Head commit:` names the local HEAD and links the evidence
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
content rule are in [evidence](evidence.md). `pnpm issue:finish` records the pushed commit and
its `verify` run; post further entries with `pnpm evidence:post`, adding `--gate <G> --item <n>`
when a check counts toward a validation gate. Record a failed or blocked check explicitly: it
keeps the work open.
