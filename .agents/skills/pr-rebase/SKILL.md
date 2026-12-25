---
name: pr-rebase
description: Rebase a Bloom pull request on origin/main and resolve its conflicts. Use when asked to rebase a PR, when a PR has merge conflicts or is behind main, or when pr:wait reports conflict or BEHIND.
---

`pnpm pr:rebase` owns the mechanics: it finds or makes the PR's worktree, rebases, verifies,
checks the title and description, refreshes the evidence `Head commit:`, pushes with a lease and
names each guardrail file whose patch changed. You own the conflicts. Run git in the worktree the
recipe prints, with `git -C <worktree>`, never in the main checkout.

1. **Rebase.** Run `pnpm -s pr:rebase <n>`.
   _Done when_ it exits 0 (go to step 4) or stops on a conflict. That stop prints the context
   steps 2 and 3 use: the worktree, the commit being applied, each conflicted file with
   the `origin/main` commits that touched it and its conflict hunks, and the files changed on
   both sides that are not in conflict.
2. **Check for a landed commit.** When the stop says the commit already landed on `origin/main`
   (a stacked PR's lower commit, squash-merged), compare the two patches before touching a file:
   `git -C <worktree> range-diff <applying>^! <landed>^!`. Trace each difference to the commits
   the stop lists under its file:
   - Every difference comes from another change on `main`: `main` has all of this commit. Run
     `git -C <worktree> rebase --skip`, then `pnpm -s pr:rebase <n>` again.
   - The branch's commit has work `main` lacks, such as a fix pushed after the lower PR merged:
     do not skip. Resolve it in step 3, keeping only that work.

   _Done when_ the landed commit is skipped, or you can name the work `main` lacks.

3. **Resolve each conflicted file.** During a rebase, `ours` is `origin/main` and `theirs` is
   the PR's commit. Work from the printed hunks and commits. Open more only where they fall
   short: a hunk marked `cut` (`git -C <worktree> diff -- <file>`), a file with no conflict
   hunks, or a listed commit whose intent its subject does not show
   (`git -C <worktree> show <sha> -- <file>`). Then:
   - Both sides add: keep both, merged into one statement where they extend the same sentence
     or list.
   - One side rewrites what the other extends: apply the extension to the rewritten text.
   - Generated files (`pnpm-lock.yaml`, `apps/api/worker-configuration.d.ts`): take `ours`,
     then regenerate (`pnpm install`, `pnpm types`) and stage the result.
   - The sides state contradictory behavior: stop and ask the user which holds.

   Check each file the stop lists as changed on both sides for a semantic conflict with what you
   resolved: a renamed symbol, a changed signature or a rule stated twice. Fix it in the same
   commit.

   Stage each file, run `git -C <worktree> -c core.editor=true rebase --continue`, and run
   `pnpm -s pr:rebase <n>` again; it stops at the next conflicting commit or verifies and
   pushes.
   _Done when_ `pr:rebase` exits 0. A `pnpm verify` failure it prints is a semantic conflict: fix
   it in a new `fix(#n): <subject>` commit on the branch and rerun; the recipe pushes it with the
   rebased commits and names it.

4. **Wait.** Run one background `pnpm pr:wait <n>` from the worktree and act on its `result`
   per [handoff](../../../docs/agents/verification.md#handoff) step 4.
   _Done when_ `result` is `passed` on the pushed head.

Report in this format. Keep the lines that apply. `Guardrail patch` names the files the recipe
reports. `Skipped as landed` pairs each commit with its commit on `main`; `Merged cleanly on both
sides` names files on a seam a conflict touched. `Next` names the `pr:wait` result.

```
PR 197 rebased and pushed: <sha> | verify: passed
Guardrail patch: changed in <files> | unchanged
Skipped as landed: <sha> -> <sha on main>
Conflicts
- <files>: <how each was resolved and why>
Merged cleanly on both sides: <files or none>
Description lines now stale: <lines or none>

Next: checks passed; the new head needs your approval.
```
