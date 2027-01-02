# Verification

Before a push, an agent runs `pnpm check:quick` and the browser spec that covers its change. CI
runs the full suite, `pnpm verify`, and gates the merge; the README lists its steps. The `verify`
workflow runs them on every push to `main`, in one job, and on every pull request outside
[Markdown mode](verify-modes.md), split between a non-browser job and three browser jobs
(`pnpm verify --job <name>`).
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

2. **Before every push**, a review fix included, run `pnpm check:quick` on the final tree, with no
   edits in progress, and push only on exit 0. It checks what the branch changed since its merge
   base with `origin/main`, and runs `pnpm verify:markdown` when that selects
   [Markdown mode](verify-modes.md). It runs no browser tests: when the change touches the web app,
   also run the affected spec with `pnpm test:browser <spec>`. Run each as a whole command: a
   trailing `echo` or `tail` replaces its exit code. An environment blocker is not a pass: report
   the blocked check and do not push. Check the branch's commit messages with
   `pnpm commit:check origin/main HEAD`.

   Both wait for a turn in the [test queue](testing.md#test-queue), so start each once in the
   background and act on its exit.

   A full local `pnpm verify` is right only when the maintainer asks for it or CI is down. No hook
   checks any of this: a mistake the quick check misses, or an agent that skips it, shows up in CI.

3. **Push the branch** and open or update its pull request ([handoff](#handoff)). Never push
   to `main`: the ruleset rejects it.

4. **Wait for the PR's checks** with one background `pnpm pr:wait <n>` from the PR's branch
   and act on its `result` ([wait and push again](#wait-and-push-again)). A red run follows
   [when CI is red](#when-ci-is-red).

5. **After the merge**, a red verify on `main` or a failed closeout is handled per
   [after the merge](after-merge.md).

History on `main` is never rewritten, and no push skips hooks with
   `--no-verify`. A PR branch is the exception that a rebase rewrites: `pnpm pr:rebase` pushes it
   with a lease on the PR's last head, after a green `pnpm check:quick` on the rebased tree.

## When CI is red

Applies to a failed check on a pull request. A red `main` follows [after the merge](after-merge.md).

1. **Read the report** that `pnpm pr:wait <n>` returned, or print it again with
   `pnpm ci:failure <n>`.
2. **Reproduce only the failed test** or step with the local command the report names. Do not run
   the full `pnpm verify`.
3. **Correct it and push** by [validation order](#validation-order) step 2, then wait again.

**Limit: two attempts per PR.** An attempt is a push meant to correct a red run. When the run is
still red after the second, stop and report to the maintainer what failed and what you tried.

**A failure that looks unrelated to the diff** may be rerun once per PR, and does not count as an
attempt. Rerun the failed jobs with `scripts/gh.sh run rerun <run> --failed`: first the `verify`
run, then the `commit-metadata` run when its `Merge check` failed because of it. Name the test to
the maintainer, in the handoff at the latest. A second failure counts as real: go to step 1.

## Handoff

**Push finished work without asking.** When a task changed files and the work is finished, commit
it, push its branch and open a draft PR by the steps below, in order, guardrail changes
included. The maintainer's approval comes after, on the PR ([approval](#approval-and-merge)). An
agent never marks a PR ready, and runs
`pnpm pr:approve` only when the maintainer asks. Exceptions:

- A request only to discuss, plan or review opens no PR. Where a skill has the maintainer approve a
  plan before the edits, such as `triage-issue`, the work starts at that approval.
- A change to the `main` ruleset is in no PR and is approved in the session
  ([guardrail changes](guardrails.md)).

### Describe the PR

**Branch** from current `origin/main`, or from an open PR's branch for a
[stacked PR](stacked-prs.md); never work on `main`. Commit per [commits](commits.md).

The PR title is the squash commit header, `type(#n): subject` in at most
92 characters. A PR that completes an issue carries exactly one
`Complete Bloom issue: #<n>` line and an `## Evidence` section whose `Head commit:` names the
local HEAD and links the evidence comments. Validate it before creating:
`pnpm pr:evidence --title "<type(#n): subject>" --body-file <path>` (sets Status In Review).
It prints the net source lines from the merge base with `origin/main`, or with the ref given
as `--base`, and fails above 400; tests, docs, the lockfile and generated files do not count.
A PR that adds a test file, or edits or renames one so that it declares more tests, carries an
`Added tests:` list with each such file's tier and local runtime
([rule and format](testing.md#report-new-tests)), before a maintenance PR's closing line.
Before pushing, run the same list checks as CI:
`pnpm commit:check origin/main HEAD --title "<title>" --body-file <path>`. It fails naming each
file that a required list omits or gives no tier or time. Open
[PR description rules](pr-description.md) only when this check or the size check fails, or for a
maintenance PR under #84.

**Open it as a draft**: push the branch, then
`gh pr create --draft --base main --title "<type(#n): subject>" --body-file <path>`.

### Wait and push again

**Wait** with `pnpm pr:wait <n>` in the background and act on its `result`: `passed` hands
off, unless `mergeState` is `BEHIND`; `failed` means [when CI is red](#when-ci-is-red);
`conflict` or `BEHIND` means `pnpm pr:rebase <n>`, with the `pr-rebase` skill for conflicts; `head-changed` means
push or pull, then wait again.

Before each push to the PR, once the commit is final, run
`pnpm pr:evidence-head <n> --head "$(git rev-parse HEAD)"`, then push and wait again:
`commit-metadata` fails while the `## Evidence` `Head commit:` names another commit, and an
edit after the push cancels the push's run and starts a second one. The edit may start a run on
the old head, which can fail and which the push cancels. If the push fails, run
`pnpm pr:evidence-head <n>` without `--head` to name the PR's head again. `pnpm pr:rebase` does
all of this itself. While checks run, edit the description only for evidence.

### Report the handoff

**Hand off** once `Merge check` is green on the current head and the evidence names that
head: report the PR link, each criterion's evidence and anything unverified. End with the
`pr-review` instruction for the [paste destination](#paste-destination-for-skills). When
the destination supports a command, put that single command alone in a `text` code block
with nothing after it.

### Approval and merge

**The maintainer approves the head commit** with `pnpm pr:approve <n> --head <sha>`, or with
`--no-review "<reason>"` to skip the review; no GitHub review is required. The command sets the
`Reviewed` status and marks a draft ready. Mergify queues a ready PR to `main` that has the
status on its head and no `do-not-merge` label, and squash-merges it once `Merge check` is
green. A push, a return to draft or that label takes the PR out of the queue, and a new head
needs a new approval, a rebase included. Marking a PR ready does not queue it by itself.

**Closeout closes the issue** once the queue merges the PR
([after the merge](after-merge.md)).

How `Merge check` and the merge queue work is in
[ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md).

## Paste destination for skills

Use the destination the user names. When they give none, use the current client if known.
Render each issue-run invocation, design handoff and review handoff for that destination:

- **Claude Code** uses `/implement-issue #123`, `/design-ticket #123`, `/design-handoff #123`
  and `/pr-review <PR URL>`.
- **Codex CLI, IDE, or desktop** uses `$implement-issue #123`, `$design-ticket #123`,
  `$design-handoff #123` and `$pr-review <PR URL>`.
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
