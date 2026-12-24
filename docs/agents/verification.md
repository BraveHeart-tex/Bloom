# Verification

`pnpm verify` is the single verification entry point; the README lists its steps. CI runs the
same `pnpm verify` in the `verify` workflow on every push to `main` and every pull request
outside [Markdown mode](#verify-modes).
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
   push only on exit 0. Run it as a whole command: a trailing `echo` or `tail` replaces its exit
   code. A pass records the tree it checked, and the `pre-push` hook refuses a commit whose tree
   has none; it is a local safeguard, CI is the gate. When the commit's whole diff from its merge
   base with `origin/main` selects [Markdown mode](#verify-modes), `pnpm verify:markdown` is
   enough. An environment blocker is not a pass: report the blocked check and do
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
   with a new PR. History on `main` is never rewritten, and no push skips hooks with
   `--no-verify`. A PR branch is the exception that a rebase rewrites: `pnpm pr:rebase` pushes it
   with a lease on the PR's last head, after a green `pnpm verify` on the rebased tree.

## Guardrail changes

A guardrail is a file or setting that decides whether a change passes. `Merge check` cannot
judge an edit to the check itself, so the maintainer reviews it in the session too:

- `eslint.config.js` and the rules it loads from `scripts/eslint/`
- `vitest.config.ts`, `playwright.config.ts` and `tsconfig*.json` in every workspace, and
  `scripts/lib/test-budget.ts`
- `knip.json`, `commitlint.config.ts`, `outbound.json` and `.prettierignore`
- `.github/workflows/`, `.husky/` and `.mergify.yml`
- `allowBuilds` in `pnpm-workspace.yaml`
- the `scripts` block of the root and every workspace `package.json`, when an existing entry
  changes or is removed, or a `pre*` or `post*` entry is added. Any other new entry and any
  dependency edit are not guardrail changes.
- `scripts/seeds/`
- the checks that `pnpm verify` and CI run, each with its test (`scripts/<check>.ts` and
  `scripts/<check>.test.ts`): `artifact-check`, `bundle-check`, `commit-check`, `deploy-guard`,
  `links-check`, `merge-check`, `outbound-check`, `types-check`, `verify` (the steps of
  `pnpm verify`), `verify-markdown`, `verify-mode`, `verify-seeds` and `verify-tree`
- the other guardrail tests: `scripts/commitlint.test.ts`, `scripts/dependency-policy.test.ts`,
  `scripts/eslint-boundaries.test.ts`, `scripts/eslint-design-tokens.test.ts`,
  `scripts/eslint-no-comments.test.ts` and `scripts/test-budget.test.ts`
- the `main` ruleset (id 30151075), which requires a pull request and `Merge check`, rejects
  deletion and non-fast-forward pushes and requires linear history

Before pushing a commit that touches any of these, show the maintainer its exact diff
(`git show --stat HEAD` and `git show HEAD -- <guardrail paths>`) and push only after they
approve that diff in the session. A ruleset change is shown as the `gh api` call and payload
and made only after the same approval. A later edit to the commit needs a fresh approval, except
that a rebase keeps the approval when it leaves every guardrail file's patch identical, each
measured from its own merge base with `origin/main`. Line numbers and the heading git prints after
them do not count; context lines do. A patch that is gone because its commit landed needs none.
`pnpm pr:rebase` makes this comparison and pushes nothing when a patch changed or is new, until it
is rerun with `--guardrails-approved <sha>` naming the rebased commit whose patches the maintainer
approved. The commit's message and evidence say why the guardrail changed. No local hook stands in for this
review or for the ruleset.

The PR also names each such file under `Guardrail changes:` ([handoff](#handoff)), and
`commit:check` fails it otherwise. The declaration makes the edit visible; it does not replace
the review, because the check runs the PR's own code. `scripts/commit-check.ts` keeps its own
copy of this list, so change both together. The ruleset is not a file, so only the review covers
it.

Run `pnpm verify:seeds --step <step>` after changing that step's command, config, check script or
seed, and a full `pnpm verify:seeds` for O1 evidence before release.

## Handoff

1. **Branch** from current `origin/main`, or from an open PR's branch for a
   [stacked PR](#stacked-prs); never work on `main`. Commit per [commits](commits.md).
2. **Describe the PR.** Its title is the squash commit header, `type(#n): subject` in at most
   92 characters. A PR that completes an issue carries exactly one
   `Complete Bloom issue: #<n>` line and an `## Evidence` section whose `Head commit:` names the
   local HEAD and links the evidence comments. Validate it before creating:
   `pnpm pr:evidence --title "<type(#n): subject>" --body-file <path>` (sets Status In Review).
   It prints the net source lines from the merge base with `origin/main`, or with the ref given
   as `--base`, and fails above 400;
   tests, docs, the lockfile and generated files do not count. Split an oversized PR; one that
   cannot be split carries a `Size exception: <reason>` line.
   A maintenance PR under #84 carries no completion line or Evidence section and ends
   `Maintenance under #84, which stays open.`; validate it with `--maintenance` added.
   A PR carries a `Removed tests:` line followed by a list naming, each with a reason, every
   `*.test.ts(x)` or `*.spec.ts(x)` file that its diff from the merge base deletes, renames to a
   non-test path, or edits or renames so that it declares fewer tests. An entry is
   `` - `<path>`: <reason> `` or `- <path> - <reason>`, with the old path of a renamed file; a
   maintenance PR puts the list before its closing line. Each `test` or `it` call with a title
   and a body counts once, modifiers included, so a `test.each` table is one test whatever its
   row count. Merging tests into one table or moving one to another file therefore needs an
   entry that says so; a rename or edit that keeps the count needs none. The count misses
   removed table rows, and cases passed to a helper such as `expectBlocked`: review catches those.
   `commit:check` fails the PR naming each file the list omits, with both counts.
   Any PR whose diff from its merge base touches the [guardrail list](#guardrail-changes) carries
   a `Guardrail changes:` line followed by a list naming each such file with a reason, in the same
   entry format, one line per entry; a maintenance PR puts it before its closing line. A rename
   counts as a delete plus an add, so name each side that is on the list. A deleted guardrail
   test needs an entry in both lists. `commit:check` fails the PR naming each file the list omits.
   No list excuses a PR that edits, renames or deletes a file `apps/api/migrations/` had at the
   merge base: `commit:check` fails it, because a deploy has applied the file. Add a migration instead.
   A PR that adds a test file, or edits or renames one so that it declares more tests, carries an
   `Added tests:` list with each such file's tier and local runtime
   ([rule and format](testing.md#report-new-tests)), before a maintenance PR's closing line.
   `commit:check` fails the PR naming each file the list omits or gives no tier or time.
3. **Open it as a draft**: push the branch, then
   `gh pr create --draft --base main --title "<type(#n): subject>" --body-file <path>`.
4. **Wait** with `pnpm pr:wait <n>` in the background and act on its `result`: `passed` hands
   off, unless `mergeState` is `BEHIND`; `failed` means fix and push; `conflict` or `BEHIND`
   means `pnpm pr:rebase <n>`, with the `pr-rebase` skill for conflicts; `head-changed` means
   push or pull, then wait again.
   Before each push to the PR, once the commit is final, run
   `pnpm pr:evidence-head <n> --head "$(git rev-parse HEAD)"`, then push and wait again:
   `commit-metadata` fails while the `## Evidence` `Head commit:` names another commit, and an
   edit after the push cancels the push's run and starts a second one. The edit may start a run on
   the old head, which can fail and which the push cancels. If the push fails, run
   `pnpm pr:evidence-head <n>` without `--head` to name the PR's head again. `pnpm pr:rebase` does
   all of this itself. While checks run, edit the description only for evidence.
5. **Hand off** once `Merge check` is green on the current head and the evidence names that
   head: report the PR link, each criterion's evidence and anything unverified.
6. **The maintainer marks the PR ready for review**; no approval is required. Mergify queues a
   ready PR to `main` without the `do-not-merge` label, and squash-merges it once `Merge check`
   is green. A push, a return to draft or that label takes the PR out of the queue.
7. **Closeout closes the issue** once the queue merges the PR: the `closeout` workflow ticks
   the declared issue's criteria, posts its evidence comment and closes it
   ([closing](tickets.md#closing)). Check its run; replay a failed one with
   `gh workflow run closeout.yml -f pr=<n>`.

The PR's checks: `verify` runs in the mode its diff selects ([verify modes](#verify-modes)) on
each push and a newer push cancels the older head's run; `commit-metadata` checks the commits,
the description and the title, and its `Merge check` job passes only when that check and the
`verify` run for the PR's exact head both succeeded, with exactly one successful
`Verify mode: <mode>` job, every job of that mode succeeded and the other mode's job skipped
(`pnpm merge:check`). A missing, failed or contradictory mode fails it, so skipped jobs alone
never pass. Editing the title or description reruns only `commit-metadata`, never `verify`.
`Merge check` reads the runs and their jobs with the default token's `actions: read` and fails
when no `verify` run appears within 10 minutes or one has not finished after 40.

Mergify tests a queued PR through its own draft on a `mergify/merge-queue/` branch. There the
metadata check passes without validation (`pnpm commit:check --event-file`), because the
queued PR's own `Merge check` validated the metadata `main` receives, while `verify`, in the
mode the draft's own diff selects, and `Merge check` run as on any PR. An edit to that draft
runs in its own concurrency group and skips both `commit-metadata` jobs, so it neither cancels
the queue's gate nor publishes a skipped `Merge check`.

### Stacked PRs

Stack a PR on another when its issue needs code from a PR that is still open. If the work does
not need that code, branch from `origin/main`. `pnpm issue:start` refuses an issue whose blocker
is open: ask the maintainer before stacking on it. Each PR still completes one issue. The steps
above apply, with these differences:

1. **Give the lower PR one commit whose subject is its PR title.** The squash merge lands it as
   `<title> (#<pr>)`, and `pnpm pr:rebase` recognizes a landed commit by that subject.
2. **Open the upper PR against the lower branch.** Branch from it, validate with
   `pnpm pr:evidence --base origin/<lower branch>` added, so the size counts only this slice, and
   create the PR with `--base <lower branch>`. `verify` and `commit-metadata` run as on any PR.
3. **Merge from the bottom up.** Mergify queues only a PR whose base is `main`. Keep every upper
   PR a draft until step 4 is done for it.
4. **After the lower PR merges,** its branch is deleted and GitHub changes the next PR's base to
   `main`. That starts no checks and leaves the lower commits on the branch, so the green
   `Merge check` is for the old head. Run `pnpm pr:rebase <n>`: it drops or stops on the landed
   commits, verifies, updates the `Head commit:` and pushes. On a conflict use the `pr-rebase`
   skill. Then wait and hand off as in steps 4 to 6 above. `pnpm pr:rebase` refuses a PR whose
   base is not `main`: it would replay the lower PR's commits onto `origin/main`.

## Verify modes

`pnpm verify:mode` (`scripts/verify-mode.ts`) picks the `verify` workflow's mode from the
pull request's `git diff --raw` between its merge base and head, and the `Verify mode: <mode>`
job publishes it:

- **Markdown mode** runs only `pnpm install --frozen-lockfile`, `pnpm format:check` and
  `pnpm links:check`, in the `Markdown checks` job. It applies only when every changed file is
  an added or edited regular, non-executable `.md` file under `docs/`, at
  `.agents/skills/<skill>/SKILL.md`, or at the root `README.md`, `GLOSSARY.md` or `AGENTS.md`.
  `docs/dependencies.md` is excluded because `scripts/dependency-policy.test.ts` reads it. `.prettierignore` skips most of
  `docs/`, so the format check covers only the Markdown it does not ignore; `pnpm links:check`
  covers the Markdown under `docs/` and `.agents/` and at the root.
- **Full mode** runs `pnpm verify` unchanged, in the `Full verify` job, for everything else: a
  rename, copy, delete, type or mode change, any other path, an empty or unreadable diff, a git
  failure, and every run that is not a `pull_request`, so every push to `main` verifies in
  full, and so does the `deploy` workflow's call of `verify.yml`
  ([deployment](../deployment.md#pipeline)).

`pnpm verify:markdown` runs the `Markdown checks` steps locally and records a Markdown pass for the
tree, apart from the full passes of `pnpm verify`. The `pre-push` hook classifies each pushed
commit's diff from its merge base with the local `origin/main` by the same rule as CI, and accepts a
Markdown pass only in Markdown mode. A diff in full mode, or one it cannot classify, such as with no
`origin/main`, needs a full pass. A branch stacked on unmerged code is in full mode.
`scripts/verify-markdown.test.ts` fails when the recipe's steps differ from the job's.

A Markdown file that a build, test or lint step reads leaves the allowlist in the same change
that starts reading it. A check that runs in both modes, such as `pnpm links:check`, is the
exception: Markdown mode runs it too, so the files it reads stay on the allowlist. A seed in
`scripts/seeds/` never finds text in app code (`apps/*/src/`, `apps/web/browser-tests/`,
`packages/` or `tests/`), where ordinary edits would make it stale: it creates a file or appends
to one. The same allowlist decides that a push to `main` skips the dev deploy and that a later
commit does not supersede a deploy (`pnpm deploy:guard`, [ordering and locking](../deployment.md#ordering-and-locking)).

## Evidence

Evidence is an issue comment, never a file in the repository: format, gate links and the
content rule are in [evidence](evidence.md). Closeout records the merged commit and the PR's
exact-head `verify` run, and `pnpm issue:finish` records a commit's `verify` run on `main` for
work with no PR; post further entries with `pnpm evidence:post`, adding `--gate <G> --item <n>`
when a check counts toward a validation gate. Record a failed or blocked check explicitly: it
keeps the work open.
