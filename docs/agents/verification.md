# Verification

`pnpm verify` is the single verification entry point; the README lists its steps. CI runs the
same `pnpm verify` in the `verify` workflow on every push to `main` and every pull request
outside [Markdown mode](verify-modes.md).
Work lands only through a pull request that the Mergify merge queue squash-merges
([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)): the `main` ruleset
rejects a direct push and requires `Merge check`, so a change is checked before it lands.

Read these only when their condition holds:

- [Guardrail changes](guardrails.md): the diff touches a guardrail file, or a step that
  `pnpm verify:seeds` covers.
- [Stacked PRs](stacked-prs.md): the work needs code from a PR that is still open.
- [Verify modes](verify-modes.md): the diff is Markdown only, a mode looks wrong, or the change
  adds a seed or a step that reads a Markdown file.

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
   base with `origin/main` selects [Markdown mode](verify-modes.md), `pnpm verify:markdown` is
   enough. An environment blocker is not a pass: report the blocked check and do
   not push. Check the branch's commit messages with `pnpm commit:check origin/main HEAD`.

   Locally, its Vitest and browser steps wait for one turn in the
   [test queue](testing.md#test-queue), so start it once in the background and act on its exit.
   It stops when files changed during that wait.

3. **Push the branch** and open or update its pull request ([handoff](#handoff)). Never push
   to `main`: the ruleset rejects it.

4. **Wait for the PR's checks** with one background `pnpm pr:wait <n>` from the PR's branch
   and act on its `result` ([handoff](#handoff) step 4).

5. **After the merge**, the queue's squash commit runs `deploy` and `commit-metadata` on
   `main`. The commit's one full verify is the `verify / Full verify` job inside `deploy`
   ([pipeline](../deployment.md#pipeline)). Find the run with
   `gh run list --workflow deploy.yml --commit "$sha" --json databaseId` and read the job with
   `gh run view <run> --json jobs`: a failed deploy after it is not a failed verify. No
   merge cancels another's verify, but an older commit's deploy is refused as superseded once a
   newer runtime commit is on `main`. A red verify on `main` is fixed forward first,
   with a new PR. History on `main` is never rewritten, and no push skips hooks with
   `--no-verify`. A PR branch is the exception that a rebase rewrites: `pnpm pr:rebase` pushes it
   with a lease on the PR's last head, after a green `pnpm verify` on the rebased tree.

## Handoff

**Push finished work without asking.** When a task changed files and the work is finished, commit
it, push its branch and open a draft PR by the steps below, guardrail changes included. The
maintainer's approval comes after, on the PR (step 6). An agent never marks a PR ready, and runs
`pnpm pr:approve` only when the maintainer asks. Exceptions:

- A request only to discuss, plan or review opens no PR. Where a skill has the maintainer approve a
  plan before the edits, such as `triage-issue`, the work starts at that approval.
- A change to the `main` ruleset is in no PR and is approved in the session
  ([guardrail changes](guardrails.md)).

1. **Branch** from current `origin/main`, or from an open PR's branch for a
   [stacked PR](stacked-prs.md); never work on `main`. Commit per [commits](commits.md).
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
   Any PR whose diff from its merge base touches the [guardrail list](guardrails.md) carries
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
   head: report the PR link, each criterion's evidence and anything unverified. End with the
   `pr-review` instruction for the [paste destination](#paste-destination-for-skills). When
   the destination supports a command, put that single command alone in a `text` code block
   with nothing after it.
6. **The maintainer approves the head commit** with `pnpm pr:approve <n> --head <sha>`, or with
   `--no-review "<reason>"` to skip the review; no GitHub review is required. The command sets the
   `Reviewed` status and marks a draft ready. Mergify queues a ready PR to `main` that has the
   status on its head and no `do-not-merge` label, and squash-merges it once `Merge check` is
   green. A push, a return to draft or that label takes the PR out of the queue, and a new head
   needs a new approval, a rebase included. Marking a PR ready does not queue it by itself.
7. **Closeout closes the issue** once the queue merges the PR: the `closeout` workflow ticks
   the declared issue's criteria, posts its evidence comment and closes it
   ([closing](tickets.md#closing)). Check its run; replay a failed one with
   `gh workflow run closeout.yml -f pr=<n>`.

The PR's checks: `verify` runs in the mode its diff selects ([verify modes](verify-modes.md)) on
each push and a newer push cancels the older head's run; `commit-metadata` checks the commits,
the description and the title, and its `Merge check` job passes only when that check and the
`verify` run for the PR's exact head both succeeded, with exactly one successful
`Verify mode: <mode>` job, every job of that mode succeeded and the other mode's job skipped
(`pnpm merge:check`). A missing, failed or contradictory mode fails it, so skipped jobs alone
never pass. Editing the title or description reruns only `commit-metadata`, never `verify`, and
an edit after the PR is merged or closed skips both `commit-metadata` jobs.
`Merge check` reads the runs and their jobs with the default token's `actions: read` and fails
when no `verify` run appears within 10 minutes or one has not finished after 40.

Mergify tests a queued PR through its own draft on a `mergify/merge-queue/` branch. There the
metadata check passes without validation (`pnpm commit:check --event-file`), because the
queued PR's own `Merge check` validated the metadata `main` receives, while `verify`, in the
mode the draft's own diff selects, and `Merge check` run as on any PR. An edit to that draft
runs in its own concurrency group and skips both `commit-metadata` jobs, so it neither cancels
the queue's gate nor publishes a skipped `Merge check`.

## Paste destination for skills

Use the destination the user names. When they give none, use the current client if known.
Render each issue-run invocation and review handoff for that destination:

- **Claude Code** uses `/implement-issue #123` and `/pr-review <PR URL>`.
- **Codex CLI or IDE** uses `$implement-issue #123` and `$pr-review <PR URL>`.
- **Codex desktop** uses the Codex command form when the composer accepts a pasted command
  directly. When it requires a skill mention from the picker, tell the user to type `@` in the
  Bloom message composer and select the named skill. After the inserted mention, enter the
  issue number and any remaining prompt text for `implement-issue`, or paste the PR URL for
  `pr-review`, then send the message.
- **Unknown destination** uses a plain-language instruction such as “Use the
  `implement-issue` skill at `.agents/skills/implement-issue/SKILL.md` for issue #123”
  or “Use the `pr-review` skill at `.agents/skills/pr-review/SKILL.md` for `<PR URL>`.”

Use the actual issue number or PR URL in the output.

## Evidence

Evidence is an issue comment, never a file in the repository: format, gate links and the
content rule are in [evidence](evidence.md). Closeout records the merged commit and the PR's
exact-head `verify` run, and `pnpm issue:finish` records a commit's verify job on `main` for
work with no PR; post further entries with `pnpm evidence:post`, adding `--gate <G> --item <n>`
when a check counts toward a validation gate. Record a failed or blocked check explicitly: it
keeps the work open.
