---
name: implement-issue
description: Implement one Bloom GitHub issue end to end, from issue:start through a draft PR the merge queue merges to closeout on merge.
disable-model-invocation: true
---

Implement the GitHub issue the user passed with the invocation (a URL or `#n`). No issue
given: ask for one. Done means the merge queue has squash-merged the work's PR into `main`, the
merged commit's verify on `main` is green, and the `closeout` workflow has closed the issue with its
evidence ([ADR 0010](../../../docs/adr/0010-pr-only-integration-through-a-merge-queue.md)).
Nothing is pushed to `main`: the ruleset rejects it.

Work **lean** throughout:

- Find paths with `rg --files`; read cited sections with `rg -n '^#' <file>` and bounded line
  ranges, never whole doc bundles. Never reread unchanged content already in context.
- Keep this issue's artifacts in `/tmp/bloom-issue-<n>/` across turns and each check attempt
  in its own log (`mktemp /tmp/bloom-issue-<n>/check-XXXXXX`). Read failures and summaries.
- Run long commands (`pnpm verify`, `gh run watch`) in the background and act once on their
  exit: Claude Code's `run_in_background`, or a Codex exec session waited on with its longest
  yield. Do independent work meanwhile.
- On `EPERM`, `EACCES`, a blocked port or a sandbox denial, request escalation once if
  supported; otherwise record the blocker and stop that verification. Never change
  application code to work around the environment, and never push with required
  verification blocked.
- Run GitHub CLI as `scripts/gh.sh` with `gh`'s arguments; choose JSON fields and filter with
  `--jq`.
- One review, done by you. Spawn reviewers or subagents only when the user asks.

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
   [design-ticket](../design-ticket/SKILL.md) from its step 2 with this `issue.json` and `base`.
   _Done when_ the estimate is stated and the issue is one tracer bullet of at most 400 lines,
   or the user, shown the estimate, approved building it as it is.

3. **Find the owner and its rules.** Read the files the issue's `## Read` section names, else
   find the owning code with `rg`. Open every spec section, ADR and gate record the issue
   cites, the [GLOSSARY.md](../../../GLOSSARY.md) terms it uses, and the
   [Testing Decisions](../../../docs/spec/testing.md#testing-decisions) section when adding
   tests. The `## Preserve` list is binding.
   For Settings references imported by #417, first read [the local protocol](../../../designs/README.md)
   and [screen contract](../../../designs/settings.md), then run `pnpm designs:check --stage` and
   outline its printed folders. No canvas access is needed. Imported export hashes are distinct
   from historical approval hashes: do not feed projections into a historical hash check or
   claim that the old approval covers different bytes.
   Otherwise, when the issue has a `## Frames` table, save its frames' `.dc.html` files from the canvas to
   `/tmp/bloom-issue-<n>/frames` and read every page of
   `pnpm -s frames:outline /tmp/bloom-issue-<n>/frames`
   ([frame outline](../../../docs/agents/design.md#frame-outline)) instead of the HTML.
   _Done when_ the owner and any frame outline are read and each acceptance criterion maps to the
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
   `pnpm test:related <files>`, `pnpm lint:changed "$base"`, `pnpm typecheck`. A behavior
   change rewrites the governing spec or ADR rule in place in the same change.
   _Done when_ the new tests pass and changed-file lint and typecheck are clean.

6. **Review.** Run `git add -N .`, `git diff --stat "$base"`, then read
   `git diff "$base" -- <file>` per file against two axes: [AGENTS.md](../../../AGENTS.md), the docs from step 3 and
   the issue's Preserve list; and each acceptance criterion. Fix what you accept.
   When the issue's `## Frames` table has the state setup columns (Account, Session, …), run
   `pnpm frames:check <n> /tmp/bloom-issue-<n>/frames` on the files step 3 saved and open every
   sheet it prints. Scope the check to affected frames when possible, and record its frame inputs
   and verdict in the PR's `## Evidence` section so `pr-review` can reuse that result
   ([frame check](../../../docs/agents/design.md#frame-check)). Fix each difference that is not
   under Known differences.
   _Done when_ every changed file is read in the diff, every criterion points to code plus its
   evidence, every sheet of the frame check is opened, and every finding is fixed or rejected with
   a one-line reason.

7. **Commit, preflight and verify.** The preflight finds in seconds what would otherwise cost
   a second full verify:
   1. Commit per [commits](../../../docs/agents/commits.md) as `type(#<n>): subject`, checking
      the message with `printf '%s\n' "$msg" | pnpm exec commitlint` first.
   2. `git fetch origin main && git rebase origin/main`. When it moved the branch, save the new
      `git rev-parse origin/main` as `base` and read what landed in the files and specs this
      issue uses: a new rule there can change a criterion without a conflict.
   3. `pnpm pr:evidence --size`. Over the limit, return to step 2's split.
   4. When the diff touches `apps/web/src/` or `apps/web/browser-tests/`, skip a separate full
      `pnpm test:browser` when `pnpm verify` is next, because verify runs it last. If iterating
      before verify, run only the affected browser spec.
   5. With no edits in progress, run `pnpm verify > <log> 2>&1` as the whole background
      command, so its exit code is the verdict. When the whole diff selects
      [Markdown mode](../../../docs/agents/verify-modes.md), run
      `pnpm verify:markdown` instead.

   _Done when_ verify exits 0 on the committed tree, rebased on the fetched `origin/main`. A
   failure returns to step 5; amend the commit with the fix.

8. **Open the PR.** Run `pnpm commit:check origin/main HEAD`. Write the description to
   `/tmp/bloom-issue-<n>/pr.md` per [handoff](../../../docs/agents/verification.md#handoff)
   (one `Complete Bloom issue: #<n>` line; an `Added tests:` list, enforced by `commit:check`,
   with the tier and [local runtime](../../../docs/agents/testing.md#report-new-tests) of each
   test file that is new or declares more tests; `## Evidence` naming the head commit and each
   criterion with its proof, which closeout links from the issue), validate it
   with `pnpm pr:evidence --title "$title" --body-file /tmp/bloom-issue-<n>/pr.md`, push the
   branch and run `gh pr create --draft --base main --title "$title" --body-file /tmp/bloom-issue-<n>/pr.md`.
   _Done when_ the draft PR exists and its number is saved to `/tmp/bloom-issue-<n>/pr`.

9. **Wait for the PR's checks.** One background `pnpm pr:wait "$(cat /tmp/bloom-issue-<n>/pr)"`
   and act on its `result` per [handoff](../../../docs/agents/verification.md#handoff) step 4;
   before each push run `pnpm pr:evidence-head <pr> --head "$(git rev-parse HEAD)"`.
   Then hand off per [handoff step 5](../../../docs/agents/verification.md#handoff): report the
   PR link and each criterion's evidence, and end with the `pr-review` instruction for the
   [paste destination](../../../docs/agents/verification.md#paste-destination-for-skills).

   The maintainer approves the head with `pnpm pr:approve` and the queue merges it; run that
   command only when they ask.
   After the draft PR is open and handed off, use `/compact` or start a fresh closeout check before
   monitoring status checks or `closeout.yml`, so those turns do not carry the full implementation
   context.
   _Done when_ the PR is merged and its squash commit's SHA is saved to
   `/tmp/bloom-issue-<n>/sha`, and on `main` that commit's `verify / Full verify` job, inside its
   `deploy` run, and its `commit-metadata` run are green. A red verify on `main` is fixed forward
   first, with a new PR.

10. **Finish.** The `closeout` workflow closes the issue on merge
    ([closing](../../../docs/agents/tickets.md#closing)): check its run with
    `scripts/gh.sh run list --workflow closeout.yml --limit 5 --json url,conclusion,displayTitle`.
    A failed run: fix the cause, then replay it with
    `scripts/gh.sh workflow run closeout.yml -f pr="$(cat /tmp/bloom-issue-<n>/pr)"`. For each
    gate-counted check, also post `pnpm evidence:post <n> --gate <G> --item <i> ...`
    ([content rule](../../../docs/agents/evidence.md#content-rule)).
    _Done when_ the issue is closed with ticked criteria and closeout's evidence comment naming
    the merged commit and the PR's exact-head `verify` run.

Report: the PR, merged commit and run links, what changed, what failed, what's next.
