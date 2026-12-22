---
name: pr-review
description: Review one Bloom pull request for scope, boundaries, regressions and proof of work, skipping everything CI already enforces.
disable-model-invocation: true
---

Review the PR the user passed (a URL or `#n`); none given: ask. Read it with
`gh pr view <n> --json title,body,files,additions,deletions`, `gh pr diff <n>` and the linked
issue (`Complete Bloom issue: #<n>`) with `gh issue view`. Read changed hunks only. Print the
review in chat; never comment on, approve or merge the PR.

## Hard Exclusions (Skip to Save Tokens)

- `pnpm-lock.yaml`, `dist/`, generated files, snapshots and fixtures' bulk data.
- Anything `pnpm verify` enforces: formatting, types, lint, knip, build, `bundle:check`
  (no health code in the Worker), `artifact:check`, `outbound:check`, tests passing.
- Commit and PR title format (`commit-metadata`), PR body shape (`pr:evidence`), audit.

## Hard Stops (Auto `SPLIT_PR` or `REQUEST_CHANGES`)

- `REQUEST_CHANGES`: the linked issue has no acceptance criteria, or the diff does work the
  issue does not ask for.
- `SPLIT_PR`: over ~400 net lines of non-test source, or files that trace to no acceptance
  criterion of the issue.
- `REQUEST_CHANGES`: weakened CI, a skipped, `.only`, deleted or loosened test, or an edit the
  issue does not name to a high-risk path: the
  [guardrail list](../../../docs/agents/verification.md#guardrail-changes), `apps/api/migrations/`,
  `apps/api/wrangler.jsonc`, `outbound.json`, `apps/api/src/security-headers.ts`,
  `packages/contracts/`, `apps/web/src/local/databases.ts`, `docs/adr/`, `docs/spec/`.

## 3-Question Review Scope (Changed Hunks Only)

1. **Boundaries & Reuse.** Against the
   [dependency rules](../../../docs/spec/README.md#modules-and-dependency-direction) lint cannot
   see: feature views write only through local commands (`apps/web/src/local/runner.ts`,
   `*-commands.ts`, `results.ts`), never tables; only the reminder coordinator sends
   instructions; contracts carry no health records; domain takes explicit inputs, no ambient
   clock or randomness. Flags a reimplemented `packages/domain` value or validator
   (`calendar-date.ts`, `validation.ts`) or a new generic repository, DI or store layer.
2. **Regressions.** Could it break existing callers, a contract schema shared by web and API,
   a record invariant or the calendar-date contract, or stored local data without a migration?
3. **Proof of Work.** Follow the PR's `## Evidence` links to the issue comments. Each
   acceptance criterion needs a real observation (command and result, Playwright journey or
   device check) at the cheapest seam that observes it. A green `verify` run or a unit test
   mirroring the new code is not proof of a storage, rendering or device claim.

## Output Contract

At most 5 findings, zero style nits, severity `BLOCKER` or `WARN` only. Any `BLOCKER` means
`REQUEST_CHANGES`; `APPROVE` allows only `WARN`s.

```
Verdict: APPROVE | REQUEST_CHANGES | SPLIT_PR
- [BLOCKER|WARN] `path:line` - 1-sentence impact + exact fix.
```
