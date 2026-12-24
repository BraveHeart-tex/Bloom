---
name: pr-review
description: Review one Bloom pull request for scope, boundaries, regressions and proof of work, skipping everything CI already enforces.
disable-model-invocation: true
---

Review the PR the user passed (a URL or `#n`); none given: ask.

1. **Summary.** Read `pnpm -s pr:context <n>`: checks, each file's kind and +/-, the net source
   lines, the linked issue and the description.
2. **Diff, one area at a time.** Group the summary's files into areas, such as a workspace, a
   folder or a source file with its test, and read each with
   `pnpm -s pr:context <n> --diff <path...>`, which removes and names excluded files, and code
   files where only the amount of whitespace changed. Continue until every file not marked
   `excluded` is read. Read the enclosing function of any hunk whose correctness depends on it,
   and any unchanged file, at the summary's `Head commit`, never in the checkout, which may be
   behind: `git show <head>:<path>` to read, `git grep <pattern> <head>` to search. Both
   commands have fetched that commit.

Print the review in chat; never comment on, approve or merge the PR.
To apply the findings afterwards, follow [applying-findings.md](applying-findings.md).

## Hard Exclusions (Skip to Save Tokens)

- `pnpm-lock.yaml`, `dist/`, generated files, snapshots and fixtures' bulk data.
- Anything `pnpm verify` enforces: formatting, types, lint, knip, build, `bundle:check`
  (no health code in the Worker), `artifact:check`, `outbound:check`, `links:check`, tests passing.
- Commit and PR title format, PR body shape and a stale `Head commit:` (`commit-metadata`),
  audit.

## Hard Stops (Auto `SPLIT_PR` or `REQUEST_CHANGES`)

- `REQUEST_CHANGES`: the linked issue has no acceptance criteria, or the diff does work the
  issue does not ask for.
- `SPLIT_PR`: over ~400 net lines of non-test source (`pr:context` prints the count), or files
  that trace to no acceptance criterion of the issue.
- `REQUEST_CHANGES`: weakened CI, a skipped, `.only`, deleted or loosened test, or an edit the
  issue does not name to a high-risk path: the
  [guardrail list](../../../docs/agents/verification.md#guardrail-changes), `apps/api/migrations/`,
  `apps/api/wrangler.jsonc`, `outbound.json`, `apps/api/src/security-headers.ts`,
  `packages/contracts/`, `apps/web/src/local/databases.ts`, `docs/adr/`, `docs/spec/`.
  An in-place rewrite of a `docs/spec/` or `docs/adr/` rule that a section in the issue's
  `## Read` governs is the change `implement-issue` requires, not a stop: check the rewrite
  states the behavior the diff implements.

## 3-Question Review Scope (Changed Hunks Only)

1. **Boundaries & Reuse.** Against the
   [dependency rules](../../../docs/spec/engineering.md#modules-and-dependency-direction) lint cannot
   see: feature views write only through local commands (`apps/web/src/local/runner.ts`,
   `*-commands.ts`, `results.ts`), never tables; only the reminder coordinator sends
   instructions; contracts carry no health records; domain takes explicit inputs, no ambient
   clock or randomness. Flags a reimplemented `packages/domain` value or validator
   (`calendar-date.ts`, `validation.ts`) or a new generic repository, DI or store layer.
2. **Regressions.** Could it break existing callers, a contract schema shared by web and API,
   a record invariant or the calendar-date contract, or stored local data without a migration?
3. **Proof of Work.** Before merge, the proof is the PR's `## Evidence` section; its issue
   comments come at closeout ([evidence](../../../docs/agents/evidence.md#where-to-post)). Open
   each test or observation it names and confirm it observes its acceptance criterion and goes
   red without the change, at the cheapest seam that observes it. A green `verify` run or a
   unit test mirroring the new code is not proof of a storage, rendering or device claim.
   Added tests are in the right [tier](../../../docs/agents/testing.md#tiers) and listed under
   `Added tests:`; a raised timeout or budget is a loosened test.

## Output Contract

At most 5 findings, zero style nits, severity `BLOCKER` or `WARN` only. Any `BLOCKER` means
`REQUEST_CHANGES`; `APPROVE` allows only `WARN`s.

```
Verdict: APPROVE | REQUEST_CHANGES | SPLIT_PR
- [BLOCKER|WARN] `path:line` - 1-sentence impact + exact fix.
```

With no findings, give the approval its reasons instead, one line per acceptance criterion of the
linked issue:

```
- <criterion, shortened> - the test (`path`, name) or observation that proves it.
```
