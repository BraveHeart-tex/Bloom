---
name: implement-issue
description: Implement one Bloom GitHub issue end to end, from issue:start to a green verify run on main and issue:finish.
disable-model-invocation: true
---

Implement the GitHub issue the user passed with the invocation (a URL or `#n`). No issue
given: ask for one. Done means the work is pushed to `main`, the pushed commit's `verify` run
is green, and `pnpm issue:finish` has closed the issue with its evidence
([ADR 0008](../../../docs/adr/0008-direct-push-to-main.md)). A PR only when the user asks for
one ([PRs on request](../../../docs/agents/verification.md#pull-requests-on-request)).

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

1. **Load the issue.** `mkdir -p /tmp/bloom-issue-<n>`, then check the tree: `git status`
   must be clean on `main`; unrelated changes stop the run, report them and ask. Run
   `git pull --ff-only origin main` and
   `pnpm issue:start <n|url> > /tmp/bloom-issue-<n>/issue.json`
   ([selecting work](../../../docs/agents/tickets.md#selecting-work)). Read the body with
   `jq -r .issue.body` and the rest with `jq 'del(.issue.body)'`, state the title, open any
   `images`. Save `git rev-parse HEAD > /tmp/bloom-issue-<n>/base`. A refusal (closed issue or
   open blocker) stops the run: report it and ask.
   _Done when_ the script exits 0, the title is stated and `base` is saved.

2. **Check the shape.** Before reading code, check the issue against
   [shape](../../../docs/agents/tickets.md#shape). If it bundles independently shippable
   outcomes or will not fit one context window: stop, propose a split by layer, and ask. On
   approval, rescope per [changing scope](../../../docs/agents/tickets.md#changing-scope).
   A design ticket (title `Design: …`) continues in
   [design-ticket](../design-ticket/SKILL.md) from its step 2 with this `issue.json` and `base`.
   _Done when_ the issue is one tracer bullet, or the user approved building it as it is.

3. **Find the owner and its rules.** Read the files the issue's `## Read` section names, else
   find the owning code with `rg`. Open every spec section, ADR and gate record the issue
   cites, the [GLOSSARY.md](../../../GLOSSARY.md) terms it uses, and the
   [Testing Decisions](../../../docs/spec/README.md#testing-decisions) section when adding
   tests. The `## Preserve` list is binding.
   _Done when_ the owner is read and each acceptance criterion maps to the rule that governs
   it.

4. **Name the proof.** Each acceptance criterion names its evidence: an existing test, a new
   test at the [cheapest seam](../../../AGENTS.md#cheapest-proof) that goes red on its
   regression, or a manual or device check. Note criteria that count toward a validation gate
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
   _Done when_ every changed file is read in the diff, every criterion points to code plus its
   evidence, and every finding is fixed or rejected with a one-line reason.

7. **Verify locally.** With no edits in progress, run `pnpm verify` in the background.
   _Done when_ it exits 0 on the final tree. A failure returns to step 5.

8. **Commit and push.** Commit per [commits](../../../docs/agents/commits.md) as
   `type(#<n>): subject`, checking the message with
   `printf '%s\n' "$msg" | pnpm exec commitlint` first. Run `pnpm commit:check origin/main HEAD`, then `git push origin main`.
   On a rejected push, follow [validation order](../../../docs/agents/verification.md#validation-order)
   step 3: rebase, verify again, push.
   _Done when_ the push succeeds and the pushed SHA is saved to `/tmp/bloom-issue-<n>/sha`.

9. **Wait for CI.** Follow [validation order](../../../docs/agents/verification.md#validation-order)
   steps 4 and 5 for the saved SHA: one background `gh run watch "$run" --exit-status`. On a
   red run, fix forward before anything else: steps 5-8 again with a new commit.
   _Done when_ the `verify` and `commit-metadata` runs for the final pushed SHA are green.

10. **Finish.** Write the evidence template to `/tmp/bloom-issue-<n>/evidence.md` (the
    `evidence:post` field lines without `Commit`; `Who: coding agent`; `Covers` lists every
    criterion with its proof), following the
    [content rule](../../../docs/agents/evidence.md#content-rule). Run
    `pnpm issue:finish <n> --evidence /tmp/bloom-issue-<n>/evidence.md --commit "$(cat /tmp/bloom-issue-<n>/sha)"`. For each gate-counted check, also post
    `pnpm evidence:post <n> --gate <G> --item <i> ...`.
    _Done when_ the issue is closed with ticked criteria and an evidence comment naming the
    commit and its `verify` run.

Report: the commit and run links, what changed, what failed, what's next.
