---
name: implement-issue
description: Implement one Bloom GitHub issue end to end, from issue:start to a draft PR with green checks, handed off for review.
disable-model-invocation: true
---

Implement the GitHub issue the user passed with the invocation (a URL or `#n`). No issue
given: ask for one. Done means the work's draft PR has green checks on its current head and is
handed off. The maintainer approves it, the merge queue merges it and the `closeout` workflow closes
the issue ([ADR 0010](../../../docs/adr/0010-pr-only-integration-through-a-merge-queue.md)).
Nothing is pushed to `main`: the ruleset rejects it.

**Triage gate.** Make this your first command, run alone, before any other read, fetch or setup:

```sh
scripts/gh.sh issue view <n|url> --json labels --jq '[.labels[].name | select(. == "needs-triage" or . == "needs-info")][0] // "none"'
```

Continue only on `none`. On a label, hard stop: your whole reply is that #n still has that label
and what it needs first, the `triage-issue` skill for `needs-triage` or the missing information for
`needs-info`, and the run ends there. The issue and its label stay as they are.

## Work lean

Throughout the run:

- Find paths with `rg --files`; read cited sections with `rg -n '^#' <file>` and bounded line
  ranges, never whole doc bundles. Never reread unchanged content already in context.
- Keep this issue's artifacts in `/tmp/bloom-issue-<n>/` across turns and each check attempt
  in its own log (`mktemp /tmp/bloom-issue-<n>/check-XXXXXX`). Read failures and summaries.
- Run long commands (`pnpm check:quick`, `pnpm pr:wait`) in the background and act once on their
  exit: Claude Code's `run_in_background`, or a Codex exec session waited on with its longest
  yield. Do independent work meanwhile.
- On `EPERM`, `EACCES`, a blocked port or a sandbox denial, request escalation once if
  supported; otherwise record the blocker and stop that verification. Never change
  application code to work around the environment, and never push with required
  verification blocked.
- Run GitHub CLI as `scripts/gh.sh` with `gh`'s arguments; choose JSON fields and filter with
  `--jq`.
- One review, done by you. Spawn reviewers or subagents only when the user asks.

## When Sonnet stops

This applies only when you run on Sonnet. Stop after two failed attempts at the same problem, or as
soon as the work turns out to need something on the
[exception list](../../../docs/agents/triage-labels.md#model-label). Then hand the ticket to Opus:

1. Commit the work in progress on the issue branch, without pushing it.
2. Write what you tried, what you found, the branch and what is left to a file, with synthetic data
   only, and post it with `pnpm issue:edit <n> --comment-file <f>`.
3. Run `scripts/gh.sh issue edit <n> --remove-label sonnet`.
4. End the run: say why you stopped and that `bloom <n>` continues on Opus.

On a resume, read the ticket's comments for such a note first.

## Steps

1. **Load the issue.** `mkdir -p /tmp/bloom-issue-<n>`, then run
   `pnpm issue:start <n|url> > /tmp/bloom-issue-<n>/issue.json`
   ([selecting work](../../../docs/agents/tickets.md#selecting-work)). Read the body with
   `jq -r .issue.body` and the rest with `jq 'del(.issue.body)'`, and state the title. Open
   `images` from `issue.json` only when needed for the reading or design work in step 3, not
   during checkout or shape setup. A refusal (closed issue or open blocker) stops the run: report
   it and ask.

   Work in a worktree unless the user asks for the main checkout. Follow
   [worktree selection and permissions](../../../docs/agents/worktrees.md#before-reusing-a-checkout)
   before switching branches or editing. Fetch `origin main` for a fresh start and compare
   against the freshly updated `origin/main`.

   - **Resume this issue first.** Check the current worktree and the registered
     worktrees for the issue's branch, even if the path does not name the issue. Verify
     any saved `/tmp/bloom-issue-<n>/base` is an ancestor of both HEAD and `origin/main`
     and matches the task's known starting point. Read the commits since that base and the
     local changes. Keep the saved base on a resume. If it is missing, use
     `git merge-base HEAD origin/main` to find the candidate. Confirm that SHA and the work
     since it match the issue, then write the recovered SHA to `/tmp/bloom-issue-<n>/base`
     before continuing. If the base or ownership is unclear, resolve it before editing.
     If the issue branch exists locally but is not checked out, verify its base and commits
     before opening it with `git worktree add <unused-path> <issue-branch>`. Keep an
     existing issue branch name on resume, or rename the helper's initial `issue-<n>`
     branch if setup stopped before that step.
   - **Reuse a fresh Codex worktree.** If it belongs to this task, is detached at the fetched
     `origin/main` and is clean, run `git switch -c <type>/issue-<n>-<slug>` there. This
     creates the branch at the verified HEAD. If the detached checkout is stale or has
     unrelated changes, leave it alone and choose a verified issue checkout or create one.
   - **Create when needed.** Run `pnpm worktree <n>` and enter the path it prints. Verify
     the clean `issue-<n>` branch at `origin/main`, then run
     `git branch -m <type>/issue-<n>-<slug>` there. Handle an occupied path or interrupted
     install using the [creation instructions](../../../docs/agents/worktrees.md#creating-or-resuming-an-issue-worktree).
   - **Main checkout by request.** Require a clean `main`, then run
     `git pull --ff-only origin main` and `git switch -c <type>/issue-<n>-<slug>`.

   For a fresh start, save the verified starting commit with
   `git rev-parse HEAD > /tmp/bloom-issue-<n>/base`. Record the selected absolute path and
   use it for all later work. Install dependencies there with
   `pnpm install --frozen-lockfile` if they are missing.
   _Done when_ `issue:start` exited 0, the title is stated, the selected checkout and its
   issue branch are verified, and `base` names the task's starting commit.

2. **Check the shape.** Before reading code, check the issue against
   [shape](../../../docs/agents/tickets.md#shape). Estimate the net source lines (added minus
   deleted, without tests, docs, lockfile and generated files) of each acceptance criterion and
   state the estimates with their total. If the issue bundles independently shippable outcomes,
   will not fit one context window or totals over 400 lines: stop, propose a split by layer,
   and ask. On approval, rescope per
   [changing scope](../../../docs/agents/tickets.md#changing-scope). Scope the user adds, in the
   invocation or later, reopens this step: estimate the issue and the additions together. Asking
   for an addition does not approve the oversized whole.
   A design ticket (title `Design: …`) continues in
   [design-ticket](../design-ticket/SKILL.md) with this `issue.json` and `base`.
   _Done when_ the estimate is stated and the issue is one tracer bullet of at most 400 lines,
   or the user, shown the estimate, approved building it as it is.

3. **Find the owner and its rules.** Read what the issue's `## Read` section names, else
   find the owning code with `rg`. Where an entry names sections, read only those. Open every spec
   section, ADR and gate record the issue cites, the
   [GLOSSARY.md](../../../GLOSSARY.md) terms it uses, and the
   [Testing Decisions](../../../docs/spec/testing.md#testing-decisions) section when adding
   tests. The `## Preserve` list is binding.
   Beyond those, before the first edit read only the code you will change, its direct callers and one
   nearby test as a pattern, each as a whole function or section. Read more only to answer a question
   you can name.
   When the issue has a `## Frames` table, read each frame's TSX in `apps/web/lab/<design ticket>/`
   and build from that code, not from images.
   Frames without that folder were approved on a canvas: follow
   [canvas frames](../../../docs/agents/design-canvas.md#building-and-reviewing-canvas-frames) here
   and in step 6.
   _Done when_ the owner and any frames are read and each acceptance criterion maps to the
   rule that governs it.

4. **Name the proof.** Each acceptance criterion names its evidence: an existing test, a new
   test at the [cheapest seam](../../../docs/agents/testing.md#cheapest-proof) that goes red on its
   regression, or a manual or device check. Name a new test's tier, within the
   [tier rules and budgets](../../../docs/agents/testing.md). Note criteria that count toward a validation gate
   ([gate record issues](../../../docs/agents/evidence.md#where-to-post)). Ask only when an
   ambiguity changes scope; otherwise pick the reading that matches the cited spec and name it
   in the evidence.
   _Done when_ every criterion names its evidence. Start building now.

5. **Build.** Reload `base=$(cat /tmp/bloom-issue-<n>/base)`. Write the step 4 tests first and
   watch each go red; load `tdd` only when designing a net-new test seam. Iterate with the
   [validation order](../../../docs/agents/verification.md#validation-order) step 1 checks:
   `pnpm test:related <files>`, `pnpm lint:changed "$base"`, `pnpm typecheck`, and once the tests
   pass, `pnpm knip`, which also rejects exports only tests use. A behavior change rewrites the
   governing spec or ADR rule in place in the same change. When the ticket builds lab frames, do
   [after the build](../../../docs/agents/design.md#after-the-build).
   _Done when_ the new tests pass and changed-file lint, typecheck and knip are clean.

6. **Review.** Run `git add -N .`, `git diff --stat "$base"`, then read
   `git diff "$base" -- <file>` per file against two axes: [AGENTS.md](../../../AGENTS.md), the docs from step 3 and
   the issue's Preserve list; and each acceptance criterion. Fix what you accept.
   When the issue has a `## Frames` table, run `pnpm lab:compare <design ticket>`, open each
   mismatch it prints once, fix it or [settle it on the ticket](../../../docs/agents/design.md#comparing-with-the-build),
   and record the command's verdict in the PR's `## Evidence`.
   _Done when_ every changed file is read in the diff, every criterion points to code plus its
   evidence, the frame comparison passes, and every finding is fixed or rejected with
   a one-line reason.

7. **Commit, preflight and quick check.** The preflight finds in seconds what would otherwise
   cost a second CI run:
   1. Commit per [commits](../../../docs/agents/commits.md) as `type(#<n>): subject`, checking
      the message with `printf '%s\n' "$msg" | pnpm exec commitlint` first.
   2. `git fetch origin main && git rebase origin/main`. When it moved the branch, save the new
      `git rev-parse origin/main` as `base` and read what landed in the files and specs this
      issue uses: a new rule there can change a criterion without a conflict.
   3. `pnpm pr:evidence --size`. Over the limit, return to step 2's split.
   4. With no edits in progress, run `pnpm check:quick > <log> 2>&1` as the whole background
      command, so its exit code is the verdict. It picks the Markdown checks by itself.
   5. When the diff touches `apps/web/src/` or `apps/web/browser-tests/`, run the affected browser
      spec the same way with `pnpm test:browser <spec>`. CI runs the full suite: no full local
      `pnpm verify` ([validation order](../../../docs/agents/verification.md#validation-order)).

   _Done when_ both exit 0 on the committed tree, rebased on the fetched `origin/main`. A
   failure returns to step 5; amend the commit with the fix.

8. **Open the PR.** Write the description to `/tmp/bloom-issue-<n>/pr.md`: one
   `Complete Bloom issue: #<n>` line; an `Added tests:` list with the tier and
   [local runtime](../../../docs/agents/testing.md#report-new-tests) of each test file that is new or
   declares more tests; `## Evidence` with a `Head commit:` line
   naming the local HEAD, and each criterion with its proof, which
   closeout links from the issue. Validate it before pushing:

   ```sh
   pnpm commit:check origin/main HEAD --title "$title" --body-file /tmp/bloom-issue-<n>/pr.md
   pnpm pr:evidence --title "$title" --body-file /tmp/bloom-issue-<n>/pr.md
   ```

   Open [describe the PR](../../../docs/agents/verification.md#describe-the-pr) and
   [PR description rules](../../../docs/agents/pr-description.md) only when one of them fails.
   Then push the branch and run
   `gh pr create --draft --base main --title "$title" --body-file /tmp/bloom-issue-<n>/pr.md`.
   _Done when_ both checks exit 0, the draft PR exists and its number is saved to
   `/tmp/bloom-issue-<n>/pr`.

9. **Wait for the PR's checks and hand off.** One background
   `pnpm pr:wait "$(cat /tmp/bloom-issue-<n>/pr)"` and act on its `result` per
   [wait and push again](../../../docs/agents/verification.md#wait-and-push-again). A red run follows
   [when CI is red](../../../docs/agents/verification.md#when-ci-is-red), with its limit of two
   attempts and one rerun. Before each push run `pnpm check:quick` and
   `pnpm pr:evidence-head <pr> --head "$(git rev-parse HEAD)"`.
   Then hand off: report what
   changed, the PR link, each criterion's evidence, any gate-counted check whose evidence is still to
   be posted after the merge, and anything unverified. End with the `pr-review` instruction for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).
   _Done when_ `Merge check` is green on the current head, the evidence names that head and the
   handoff is reported.

The run ends here. The maintainer approves the head with `pnpm pr:approve`; run that command only
when they ask. Open [after the merge](../../../docs/agents/after-merge.md) only when they report a
failure there, or when this session's next work waits for the merge.
