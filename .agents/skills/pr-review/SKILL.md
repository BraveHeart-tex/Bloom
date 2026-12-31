---
name: pr-review
description: Review one Bloom pull request for scope, boundaries, regressions and proof of work, skipping everything CI already enforces.
disable-model-invocation: true
---

Review the PR the user passed (a URL or `#n`). None given: list the open PRs whose head commit has
no `Reviewed` status with the command below. Review the PR when there is only one; otherwise print
the list and ask which. When this session already reviewed the PR, open
[second-review.md](second-review.md) first.

```bash
scripts/gh.sh pr list --state open --limit 100 --json number,title,url,isDraft,headRefName,headRefOid,statusCheckRollup --jq '.[] | select(.headRefName | startswith("mergify/") | not) | select(any(.statusCheckRollup[]; .context == "Reviewed" and .state == "SUCCESS") | not) | "- [#\(.number) \(.title)](\(.url)) at \(.headRefOid[0:7])\(if .isDraft then ", draft" else "" end)"'
```

1. **Summary.** Read `pnpm -s pr:context <n>`: the linked title, the head commit and the form of its
   file links, checks, why a failed `verify` run is red ([judging CI](#judging-ci)), each file's
   kind, +/- and marks (`guardrail: declared`, `guardrail: undeclared`, `high-risk`), the net source
   lines, the linked issue and the description. Record the full head SHA for this review.
   The recipe fetches Git objects, so a blocked fetch may need
   [approval](../../../docs/agents/worktrees.md#managed-permissions).
2. **Early Stops.** Check `pr:context`'s net source line count (~400), whether the linked issue has
   acceptance criteria, and any `guardrail` or `high-risk` marks. If a Hard Stop is already
   conclusive, report **Split this PR** or **Request changes** immediately and skip the diff, mutations and
   frame checks.
3. **Diff, one area at a time.** Group the summary's files into areas, such as a workspace, a
   folder or a source file with its test, and read each with
   `pnpm -s pr:context <n> --diff <path...>`, which removes and names excluded files, and code
   files where only the amount of whitespace changed. In Markdown files, `[... <n> cut ...]` stands
   for unchanged text; `--show` prints the whole line. When its last line is a
   `Rest of the output:` command, run that too. Continue until every file not marked `excluded` is
   read to its end. Keep separate `--diff` calls for large areas. Read the enclosing function of any
   hunk whose correctness depends on it, and any unchanged file the review needs, by the
   [reading rules](#reading-around-the-diff). If the PR head moves while reviewing, refresh the
   summary and recheck the affected areas at the new head before reporting a verdict on it.
4. **Report.** Check the head and CI [once more](#judging-ci), print the [report](#report) in chat,
   then act on the [reply](#replies). The review itself writes nothing to GitHub.

## Reading Around the Diff

These rules limit how much of a file you read, never which files. They cover code and docs, including
the docs this skill links, but not the files in this skill's own folder: open those directly and whole.

- **Search first** at the PR's head commit: `git grep -n <pattern> <head> -- <path>` finds a function
  or a caller, and `git grep -n '^#' <head> -- <doc>` lists a doc's headings.
- **Then read only the matching function or doc section** with
  `pnpm -s pr:context <n> --show <path>:<from>-<to> <path>:<from>-<to>`, several targets per call.
  Read a whole file only when it is under about 150 lines or all of it matters.
- **`--show` is the only way to read a file.** Do not use `git show <sha>:<path>`, and do not read the
  checkout, which may be behind the PR.
- **LSP** reads a checkout, so use it only in a review worktree that already exists at the PR's head
  for a mutation or frame check, with dependencies installed and no hunk reverted. Pass absolute
  paths in that worktree. Never create a worktree for LSP. Its first answers can leave out callers
  while it loads, so compare them with `git grep` before you conclude there are no others.

## Hard Exclusions (Skip to Save Tokens)

- `pnpm-lock.yaml`, `dist/`, generated files, snapshots and fixtures' bulk data.
- Anything `pnpm verify` enforces in CI: formatting, types, lint, knip, build, `bundle:check`
  (no health code in the Worker), `artifact:check`, `outbound:check`, `links:check`, tests passing.
- Commit and PR title format, PR body shape and a stale `Head commit:` (`commit-metadata`),
  audit.

## Hard Stops (Auto Split This PR or Request Changes)

- **Request changes:** the linked issue has no acceptance criteria, or the diff does work the
  issue does not ask for.
- **Split this PR:** over ~400 net lines of non-test source (`pr:context` prints the count), or files
  that trace to no acceptance criterion of the issue.
- **Request changes:** weakened CI, or a skipped, `.only`, deleted or loosened test.
- **Request changes:** an edit to a file `pr:context` marks `guardrail` or `high-risk` that no
  acceptance criterion needs. When a criterion needs the edit but the issue does not name the
  file, report a finding that does not block the merge. An in-place rewrite of a `docs/spec/`
  or `docs/adr/` rule that a section in the issue's `## Read` governs is the change
  `implement-issue` requires, not a stop: check the rewrite states the behavior the diff implements.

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
   Check a claim about an outside tool or service on the page the evidence cites, and open
   another page only when that one does not settle it.
   When the linked issue has a `## Frames` table, follow
   [frame-check.md](frame-check.md). Open it before you create a mutation worktree, because both
   checks share one.
   Added tests are in the right [tier](../../../docs/agents/testing.md#tiers) and listed under
   `Added tests:`; a raised timeout or budget is a loosened test.

## Judging That a Test Goes Red

Settle every acceptance criterion of the linked issue by one of these methods. One that is unproven
or weakly proven is a finding, unless it is `not checked`; a documentation criterion is settled by
reading.

- **`reading`**, the default: read the test's assertion against the diff and name to yourself the
  changed line whose removal fails it.
- **`mutation`**, when reading cannot settle it: use a disposable detached checkout you
  create for this review. Keep it separate from the current checkout and the PR branch,
  even if the current worktree is already detached.
  1. From any Bloom checkout, run `git worktree add --detach <unused-absolute-path> <reviewed-head>`
     at the full SHA from the review. Use a unique path under the main checkout's
     `.claude/worktrees/`. If the commit is missing, fetch that SHA from origin first.
  2. Verify [checkout identity](../../../docs/agents/worktrees.md#before-reusing-a-checkout),
     a clean detached HEAD and the exact reviewed SHA before installing or editing.
     Run `pnpm --dir <worktree> install --frozen-lockfile`, revert the hunk there, then run
     `pnpm --dir <worktree> test <file> -t "<test name>"`.
  3. Run `git worktree remove --force <worktree>` only on the disposable checkout you added,
     after confirming its changes are your own experiment. If permission blocks creation
     or cleanup, follow [managed permissions](../../../docs/agents/worktrees.md#managed-permissions).
     If you cannot create the checkout, use reading when it settles the proof, or report
     the check under `Not checked:`.
- **`not checked`**: neither was done, or the proof is an observation no test makes. Say why under
  `Not checked:`.

## Judging CI

This applies to a pending or red `verify` run, whatever the hard exclusions skip. Judge each
failure under `## Failed verify run` on its own.

Before the verdict, read the head and the checks once more:

```bash
scripts/gh.sh pr view <n> --json headRefOid,statusCheckRollup --jq '.headRefOid, (.statusCheckRollup[] | "\(.name // .context): \(if (.conclusion // "") != "" then .conclusion else (.state // .status) end)")'
```

Never wait for CI or poll it. When a check turned red since the summary, read the summary again for
its failures.

| CI                                     | Review                                           |
| -------------------------------------- | ------------------------------------------------ |
| Still pending at that read             | Named under `Not checked:`                       |
| Red, failure also on `main`            | Finding that does not block, recommended as file |
| Red, failure caused by the PR          | Finding that blocks the merge                    |
| Red, neither, such as a runner failure | Named under `Not checked:`                       |

- `also failing on main` for a whole check, such as `eslint`, is the same failure only when both
  logs show the same error. A different error in the PR's log is judged on its own.
- `not failing on main` alone does not prove the PR caused it: a time limit or a race can fail on
  any run. Trace the failure to the diff first. When nothing in the diff explains it, it is
  neither.
- For `Cause unknown` or `unknown on main`, judge by the log lines and the diff. Never call it
  the same cause as `main`.

## Report

Write for the maintainer, a smart reader who has not opened the diff or the issue. Tell them what
happens in the app or the repository and why it matters, in everyday words and full sentences.
Explain a code name or project term where it first appears, or say what it does instead. Print
Markdown that renders in chat, in the shape of the [example](#example-report):

- **Heading:** `Approve`, `Request changes` or `Split this PR`, then the summary's linked PR title.
- **Opening:** whether the code works, how many findings there are and whether any blocks the merge.
  Then your overall recommendation in bold, with its reason. For a split, say which parts go where.
- **Findings:** at most 5, no style nits, as a numbered list with those that block the merge first.
  A blocking finding means `Request changes` or `Split this PR`. Each finding has:
  - a bold title that states the problem, starting with `Blocks the merge:` when it does;
  - two to four sentences: what is wrong, then who it affects, when, and what happens to them;
  - on its own line, **Recommendation:** with one of these, its reason and a link to the file and
    line at the reviewed commit:
    - **Fix now**, for what this PR caused or its issue asks for, and always for a blocking finding.
      Say what the fix is.
    - **File an issue**, for a real problem that stands without this PR. Give the proposed title.
    - **Skip**, when the fix costs more than the problem does.
- **Not checked:** what the review did not verify and why, or `nothing`. This is what an approval
  does not cover, so always print it.
- **Replies:** the ones that apply, with the reply that carries out your recommendations first and
  marked `(recommended)`.

Checks that passed stay out of the report: CI, criteria met, line count, guardrail and high-risk
files. One that needs attention is a finding.

Finding numbers stay in chat. A commit, PR description, issue or comment describes the finding
instead, because GitHub links `#` and a number to an issue.

## Replies

- **`fix all`**, or **`fix`** with finding numbers: follow
  [applying-findings.md](applying-findings.md) for every open finding, or for those named.
- **`file`** with finding numbers: open an issue for each with `pnpm issue:create`
  ([issue tracker](../../../docs/agents/issue-tracker.md)), under its proposed title.
- **`approve`:** run `pnpm pr:approve <n> --head <sha>` and report the result. `<sha>` is the full
  commit you last reported on: the reviewed one, or the pushed fix commit. When a finding that blocks
  the merge is still open, name it and ask once first. When the command refuses a moved head,
  report that and offer a [second review](second-review.md). Run `--no-review` only when the
  maintainer asks to skip the review and gives the reason.
- **Several at once**, such as `fix all and approve` or `fix 1, file 2 and approve`: do each in that
  order, approving the pushed fix commit without asking again. When a finding could not be fixed,
  report it and stop before the approval.

A reply that names numbers applies to those findings whatever you recommended. When another
numbered list came later in the session, such as a retrospective, a bare number means the most
recent list.

## Example Report

Everything below is one report as it is printed.

### Approve: [PR #210: feat(#73): add reminders](https://github.com/BraveHeart-tex/Bloom/pull/210)

Reminders work as the issue asks. I found two small problems, and neither blocks the merge.
**I recommend fixing the first in this PR and filing the second**, because only the first comes from
this change.

1. **Paused reminders use up the daily limit.** Bloom allows three reminders a day, and a paused one
   still counts. Someone with two active reminders and one paused cannot turn on another, even though
   only two will ever go off.\
   **Recommendation:** Fix now, since this PR adds the limit. Leave paused reminders out of the
   count. ([reminders.ts:42](https://github.com/BraveHeart-tex/Bloom/blob/e7c91970c2f1a4b8d3e6f5a7b9c8d1e2f3a4b5c6/apps/web/src/local/reminders.ts#L42))
2. **The settings list jumps when the phone goes offline.** The list is sorted again each time the
   connection drops, so a person can tap the wrong row. It already happened before this PR.\
   **Recommendation:** File an issue, "Keep the settings order when offline", since the fix belongs to
   the settings page. ([settings.ts:18](https://github.com/BraveHeart-tex/Bloom/blob/e7c91970c2f1a4b8d3e6f5a7b9c8d1e2f3a4b5c6/apps/web/src/local/settings.ts#L18))

**Not checked:** whether the notification appears on a real iPhone. No test covers that, so it needs a
try on a device.

Reply `fix 1, file 2 and approve` (recommended), `fix all`, `fix 1`, `file 2` or `approve`.
