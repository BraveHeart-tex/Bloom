# Applying review findings

Run when the maintainer replies `fix` to a `pr-review` of an open PR. Each finding lands as its own
commit on the PR's branch.

1. **Open the branch.** `git worktree list` names the worktree that has the PR's branch; work
   there when it is clean and at the PR head. Otherwise check the branch out into
   `.claude/worktrees/` with `git worktree add`. When the PR head is not the commit the
   report names, read `git diff <reviewed commit> HEAD` and drop each finding a newer commit
   already fixes.
   _Done when_ the worktree is clean, `git rev-parse HEAD` matches the PR head and each dropped
   finding is reported with the commit that fixed it.
2. **Fix each finding.** Write the test that observes the finding first, then the fix. Rewrite
   any spec rule the fix changes in place.
   _Done when_ each finding's test passes with its fix and goes red with the fix reverted.
   Record which tests went red.
3. **Commit.** One `fix(#n): <subject>` commit per finding, with the PR's issue as `#n`
   ([commits](../../../docs/agents/commits.md)). Run `pnpm lint:changed origin/main` and fix what
   it reports, then run `pnpm verify`. To correct an unpushed finding commit, amend it when it is
   the last one; otherwise add another `fix(#n): <subject>` commit, which the merge queue
   squashes. The commit hook rejects a `fixup!` subject. Never amend a pushed commit.
   _Done when_ `pnpm verify` passes on the last commit.
4. **Refresh and push.** Add each fix to the PR description: the behavior it adds and, under
   `## Evidence`, the tests that prove it and what went red without it. Run
   `pnpm pr:evidence-head <n> --head "$(git rev-parse HEAD)"`, then push the branch.
   _Done when_ `pnpm -s pr:context <n>` shows the new head and the `commit-metadata` check
   passes.
5. **Report the fixes**, not a new review, as Markdown that renders in chat:
   - one line per finding: its number from the review, `fixed in <short commit>` and the test that
     proves it, or why it is still open;
   - `CI: green`, `CI: pending` or `CI: red` for the new head;
   - when no `BLOCKER` is open, `pnpm pr:approve <n> --head <full new head>` in a `bash` code block.

   After `fix all and approve`, run that command instead of printing it. Mergify waits for a
   pending `Merge check`.
   _Done when_ every finding the reply named has its line.
