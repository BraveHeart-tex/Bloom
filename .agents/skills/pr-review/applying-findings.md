# Applying review findings

Run when the maintainer replies `fix` to a `pr-review` of an open PR. Each finding lands as its own
commit on the PR's branch.

1. **Open the branch.** Read the open PR's current branch, repository and full head SHA
   from GitHub. Fetch the commit and follow
   [PR worktree selection](../../../docs/agents/worktrees.md#selecting-a-pr-worktree-for-edits).
   If the PR is from a fork, use an authorized checkout of its head repository and branch.
   On a fresh start, require a clean checkout at the current PR head and record its path
   and starting SHA in the task's notes. On resume, confirm that SHA is still the PR head
   and is an ancestor of local HEAD. Inspect every local commit and change since it. Proceed only with this task's work. If the PR head moved since the
   report, compare `git diff <reviewed-commit> <pr-head>`, recheck the findings affected by
   that diff and drop each finding a newer commit already fixes.
   _Done when_ the checkout and PR branch are verified against the current PR head, any
   resumed work is accounted for, and each dropped finding names the commit that fixed it.
2. **Fix each finding.** Write the test that observes the finding first, then the fix. Rewrite
   any spec rule the fix changes in place.
   _Done when_ each finding's test passes with its fix and goes red with the fix reverted.
   Record which tests went red.
3. **Commit.** One `fix(#n): <subject>` commit per finding, with the PR's issue as `#n`
   ([commits](../../../docs/agents/commits.md)). Run `pnpm check:quick`, and the affected
   browser spec with `pnpm test:browser <spec>` when a fix touches the web app, and fix what they
   report. To correct an unpushed finding commit, amend it when it is
   the last one; otherwise add another `fix(#n): <subject>` commit, which the merge queue
   squashes. The commit hook rejects a `fixup!` subject. Never amend a pushed commit.
   _Done when_ both pass on the last commit.
4. **Refresh and push.** Add each fix to the PR description: the behavior it adds and, under
   `## Evidence`, the tests that prove it and what went red without it. Run
   `pnpm pr:evidence-head <n> --head "$(git rev-parse HEAD)"`, then push the branch.
   _Done when_ `pnpm -s pr:context <n>` shows the new head and the `commit-metadata` check
   passes.
5. **Report the fixes**, not a new review, in the plain language of the
   [report](SKILL.md#report):
   - one line per finding: its number from the review, what now happens instead and the test that
     proves it, or why it is still open;
   - CI only when it is pending or red for the new head, and what that means;
   - your recommendation and the replies that apply, `approve` among them when no finding that
     blocks the merge is open.

   When the reply also asked to approve, run `pnpm pr:approve <n> --head <full new head>` instead of
   offering it. Mergify waits for a pending `Merge check`.
   _Done when_ every finding the reply named has its line.
