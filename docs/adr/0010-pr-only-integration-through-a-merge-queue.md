# PR-only integration through a merge queue

Status: accepted, 2026-12-22. Supersedes [ADR 0008](0008-direct-push-to-main.md).

Work integrates only through a pull request that a Mergify merge queue squash-merges into `main`. The `main` ruleset requires a pull request, with zero approving reviews, and `Merge check` as its only required status check, so a direct push to `main` is rejected. It still rejects deletion and non-fast-forward pushes and requires linear history.

An agent works on a branch from current `origin/main`, or from a lower PR's branch for a [stacked PR](../agents/stacked-prs.md), and opens the PR as a draft whose description passes `pnpm pr:evidence`. It waits on the PR's checks with `pnpm pr:wait`. The maintainer marks the PR ready for review: that click is the control point. `.mergify.yml` has one `default` queue that takes a PR to `main` that is not a draft and has no `do-not-merge` label. `merge_protections_settings.auto_merge_conditions` makes the ruleset's required `Merge check` gate both entry to the queue and the merge. The queue squash-merges with the PR title as the commit header and a blank body, so the title follows `type(#n): subject` and fits in 92 characters.

`Merge check` passes only when the PR's metadata check and the `verify` run for its exact head both succeeded ([#92](https://github.com/BraveHeart-tex/Bloom/issues/92)), because GitHub counts a skipped required check as passing. Mergify tests a queued PR through its own draft PR on a `mergify/merge-queue/` branch of this repository. That draft is never merged, so its metadata check passes without validation (`pnpm commit:check --event-file`); the queued PR's own `Merge check` already checked the title and description `main` receives. An `edited` event on that draft runs in its own concurrency group and skips both jobs, so it can neither cancel the queue's gate nor publish a skipped `Merge check`.

A completing PR carries exactly one `Complete Bloom issue: #<n>` line and a nonempty `## Evidence` section. On merge, the `closeout` workflow ([#95](https://github.com/BraveHeart-tex/Bloom/issues/95)) runs `main`'s `pnpm closeout:pr` on the push of the merged commit, without checking out PR code (GitHub blocks `pull_request_target` in public repositories by default): it ticks the declared issue's acceptance criteria, records the merged commit and the PR's exact-head `verify` run that `Merge check` accepted, and closes it. `pnpm issue:finish` remains for work with no PR. A PR that only adds or edits allowlisted Markdown runs `verify` in Markdown mode ([#94](https://github.com/BraveHeart-tex/Bloom/issues/94), [verify modes](../agents/verify-modes.md)): install and format check instead of the full `pnpm verify`, which every other PR and every push to `main` still runs, and `Merge check` accepts it only with one successful mode proof.

## Considered options

- **Direct push to `main` with verify-before-push (ADR 0008).** Superseded: a failure on `main` was detected after it landed instead of prevented, and nothing on the server enforced verify-before-push or the guardrail review.
- **Required approving review on every PR.** Rejected: routine approved work integrates autonomously after gates (Q66). The ready-for-review click is the maintainer's control point.
- **GitHub's native merge queue or classic branch protection.** Not used: Mergify honors the ruleset's required check for both queue entry and merge, as in Meddies. Classic protection is the fallback only if the ruleset cannot require a PR while letting Mergify merge.
- **Closing keywords (`Closes #n`).** Still rejected: GitHub closes the issue but leaves acceptance criteria unticked and records no merged-commit evidence on the issue.

## Consequences

- Required checks block a change before it lands, which restores the "required checks" part of ADR 0004's source protection. O1's protected integration item is: the ruleset requires a PR and `Merge check`.
- `pnpm verify` stays the single verification entry point. CI runs it unchanged on every PR and on every push to `main`.
- Each merge to `main` verifies in full once, inside its `deploy` run ([deployment](../deployment.md#pipeline)), and a newer merge that deploys cancels an older one's verify. To finish an issue on a cancelled commit, rerun that run with `gh run rerun`.
- No recipe skips or weakens a gate: no `--no-verify`, no force push to `main`, no bypass of the queue. Rebasing a PR branch on `origin/main` rewrites only that branch: `pnpm pr:rebase` pushes it with a lease on the PR's last head after a green `pnpm verify`, and CI checks the new head again before `Merge check` passes.
- Fork and other untrusted PR jobs still receive no secrets.
