---
name: pr-review
description: Review one Bloom pull request for scope, boundaries, regressions and proof of work, skipping everything CI already enforces.
disable-model-invocation: true
---

Review the PR the user passed (a URL or `#n`); none given: ask.

1. **Summary.** Read `pnpm -s pr:context <n>`: checks, why a failed `verify` run is red
   ([judging CI](#judging-ci)), each file's kind, +/- and marks (`guardrail: declared`,
   `guardrail: undeclared`, `high-risk`), the net source lines, the linked issue and the
   description.
2. **Diff, one area at a time.** Group the summary's files into areas, such as a workspace, a
   folder or a source file with its test, and read each with
   `pnpm -s pr:context <n> --diff <path...>`, which removes and names excluded files, and code
   files where only the amount of whitespace changed. Continue until every file not marked
   `excluded` is read. Read the enclosing function of any hunk whose correctness depends on it,
   and any unchanged file, at the summary's `Head commit`, never in the checkout, which may be
   behind: `git show <head>:<path>` to read, `git grep <pattern> <head>` to search. Both
   commands have fetched that commit.
3. **Report.** Print the review in chat in the [output contract](#output-contract), then act on
   the [reply](#replies-to-next). Never comment on, approve or merge the PR.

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
- `REQUEST_CHANGES`: weakened CI, or a skipped, `.only`, deleted or loosened test.
- `REQUEST_CHANGES`: an edit to a file `pr:context` marks `guardrail` or `high-risk` that no
  acceptance criterion needs. When a criterion needs the edit but the issue does not name the
  file, report a `WARN` instead. An in-place rewrite of a `docs/spec/` or `docs/adr/` rule that a section in the issue's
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
   each test or observation it names and confirm it observes its acceptance criterion and
   [goes red](#judging-that-a-test-goes-red) without the change, at the cheapest seam that
   observes it. A green `verify` run or a
   unit test mirroring the new code is not proof of a storage, rendering or device claim.
   Added tests are in the right [tier](../../../docs/agents/testing.md#tiers) and listed under
   `Added tests:`; a raised timeout or budget is a loosened test.

## Judging That a Test Goes Red

Name the method for each criterion in the report:

- **`reading`**, the default: read the test's assertion against the diff and name to yourself the
  changed line whose removal fails it.
- **`mutation`**, when reading cannot settle it: in a detached worktree of your own, revert the
  source hunk, run only that test and see its assertion fail. Never do this in the checkout or in
  another session's worktree.
  1. `git worktree add --detach .claude/worktrees/review-<n> <head>` from the main checkout, then
     `pnpm --dir <worktree> install --frozen-lockfile`.
  2. Revert the hunk there and run `pnpm --dir <worktree> test <file> -t "<test name>"`.
  3. `git worktree remove --force .claude/worktrees/review-<n>`, the worktree you added.
- **`not checked`**: neither was done, or the proof is an observation no test makes. Say why under
  `Not checked:`.

## Judging CI

This applies to a pending or red `verify` run, whatever the hard exclusions skip. Judge each
failure under `## Failed verify run` on its own:

| CI                                     | Review                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Pending                                | Read the checks again before printing the verdict. Still pending: `CI: pending`, named under `Not checked:` |
| Red, failure also on `main`            | `WARN`, proposed as `file issue`                                                                            |
| Red, failure caused by the PR          | `BLOCKER`                                                                                                   |
| Red, neither, such as a runner failure | Named under `Not checked:`                                                                                  |

- `also failing on main` for a whole check, such as `eslint`, is the same failure only when both
  logs show the same error. A different error in the PR's log is judged on its own.
- `not failing on main` alone does not prove the PR caused it: a time limit or a race can fail on
  any run. Trace the failure to the diff first. When nothing in the diff explains it, it is
  neither.
- For `Cause unknown` or `unknown on main`, judge by the log lines and the diff. Never call it
  the same cause as `main`.

## Output Contract

At most 5 findings, numbered, zero style nits, severity `BLOCKER` or `WARN` only. Any `BLOCKER`
means `REQUEST_CHANGES` or `SPLIT_PR`; `APPROVE` allows only `WARN`s. Every review prints every
part, with `none` for an empty one:

```
Verdict: APPROVE | PR 210 at e7c9197 | CI: green | 0 BLOCKER, 1 WARN
1. [WARN] `path:line` - 1-sentence impact + exact fix.

Proof
- <criterion> -> <test or observation> | red by: mutation / reading / not checked
Stops: size 0/400 | guardrails: none | high-risk: docs/spec/testing.md (needed by criterion 2)
Not checked: <what the review did not verify>

Next: 1 -> fix here. Reply "fix", "file" or "merge as is".
```

- **Verdict:** `APPROVE`, `REQUEST_CHANGES` or `SPLIT_PR`, with the head commit reviewed, and
  `CI: green`, `CI: pending` or `CI: red`.
- **Proof:** one line per acceptance criterion of the linked issue.
- **Stops:** the net source lines, then each marked file with the criterion that needs it or
  `needed by no criterion`, and for a guardrail whether it is declared.
- **Next:** each finding by number, as `fix here` or as `file issue "<proposed title>"`. Fix here
  what this PR caused or its issue asks for; file what stands without this PR. A `BLOCKER` is
  always `fix here`. With no findings: `Next: none. Reply "merge as is".`

### Replies to `Next:`

- **`fix`:** follow [applying-findings.md](applying-findings.md) for the `fix here` findings.
- **`file`:** open an issue for each `file issue` finding with `pnpm issue:create`
  ([issue tracker](../../../docs/agents/issue-tracker.md)), under its proposed title.
- **`merge as is`:** do nothing; the maintainer merges.

A reply that names finding numbers, such as `file 2`, applies to those findings whatever `Next:`
proposed.
