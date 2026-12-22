# Direct push to main with verify-before-push and declared finish

Status: superseded by [ADR 0010](0010-pr-only-integration-through-a-merge-queue.md) on 2026-12-22. Originally accepted 2026-12-21; it superseded [ADR 0007](0007-autonomous-merge-via-draft-handoff.md).

Work integrates by pushing straight to `main`. A pull request is used only when the maintainer asks for one for a given change. Before every push the agent runs `pnpm verify` locally and pushes only on a green result. CI runs the same `pnpm verify` on every push to `main`. A red `main` is fixed forward before any other work is pushed. The `main` ruleset rejects force pushes and branch deletion, and only the maintainer and the maintainer's agents can push.

An issue completes through `pnpm issue:finish <n>` once the pushed commit's `verify` run on `main` is green. It ticks the issue's acceptance criteria, posts or reuses one evidence comment that records the pushed commit SHA and the CI run link, and closes the issue as completed. Commits reference their issue in the scope (`type(#n): subject`) and never carry closing keywords.

When the maintainer asks for a PR, the PR recipes still apply (`pr:evidence`, `pr:evidence-head`, `pr:wait`). The maintainer merges it, and the issue still closes through `issue:finish`.

## Considered options

- **Draft PR handoff with a merge queue and a required `Merge check` (ADR 0007).** Rejected by the maintainer: for a single-maintainer project the PR, queue and closeout workflow cost more than they protect. Checks that block before landing are traded for verify-before-push and fix-forward.
- **A commit declaration (`Complete Bloom issue: #<n>`) closed by a workflow on push.** Rejected: it needs a trailer-like line that conflicts with the no-trailers commit rule, and a commit message has no place for evidence. One manual finish recipe is simpler.
- **Closing keywords (`Closes #n`).** Still rejected: GitHub closes the issue but leaves acceptance criteria unticked and records no commit evidence on the issue.

## Consequences

- No check blocks a commit before it lands on `main`. CI runs after the push, so a failure is detected rather than prevented. This weakens the "required checks" part of ADR 0004's source protection, and the O1 "protected integration" item is redefined to match: the ruleset blocks force pushes and deletion, restricts who can push, and `verify` runs on every push to `main`.
- No recipe skips or weakens a gate: no `--no-verify`, no force push, and no push without a green local `pnpm verify`.
- No merge queue, `Merge check` aggregator or closeout workflow is built.
- Fork and other untrusted PR jobs still receive no secrets.
