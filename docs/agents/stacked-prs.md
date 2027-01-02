# Stacked PRs

Stack a PR on another when its issue needs code from a PR that is still open. If the work does
not need that code, branch from `origin/main`. `pnpm issue:start` refuses an issue whose blocker
is open: ask the maintainer before stacking on it. Each PR still completes one issue. The
[handoff](verification.md#handoff) steps apply, with these differences:

1. **Give the lower PR one commit whose subject is its PR title.** The squash merge lands it as
   `<title> (#<pr>)`, and `pnpm pr:rebase` recognizes a landed commit by that subject.
2. **Open the upper PR against the lower branch.** Branch from it, validate with
   `pnpm pr:evidence --base origin/<lower branch>` added, so the size counts only this slice, run
   `pnpm commit:check` from `origin/<lower branch>` instead of `origin/main`, and create the PR with `--base <lower branch>`. `verify` and `commit-metadata` run as on any PR.
3. **Merge from the bottom up.** Mergify queues only a PR whose base is `main`. Keep every upper
   PR a draft until step 4 is done for it.
4. **After the lower PR merges,** its branch is deleted and GitHub changes the next PR's base to
   `main`. That starts no checks and leaves the lower commits on the branch, so the green
   `Merge check` is for the old head. Run `pnpm pr:rebase <n>`: it drops or stops on the landed
   commits, verifies, updates the `Head commit:` and pushes. On a conflict use the `pr-rebase`
   skill. Then wait and hand off as in [handoff](verification.md#handoff), from
   [wait and push again](verification.md#wait-and-push-again) on.
   `pnpm pr:rebase` refuses a PR whose base is not `main`: it would replay the lower PR's commits
   onto `origin/main`.
