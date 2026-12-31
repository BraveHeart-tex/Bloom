# Agent worktrees

Use the checkout the task already owns when it fits the operation. Find linked checkouts with
`git worktree list --porcelain`, including ones outside `.claude/worktrees/`. The first entry
is the main checkout. Use absolute paths from the list. Codex can start in a detached worktree
and carry over local changes from the starting checkout. Claude Code can enter an existing
worktree with `EnterWorktree` and its `path` parameter.
[Codex worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)
· [Claude Code worktrees](https://code.claude.com/docs/en/worktrees)

## Before reusing a checkout

1. In the candidate, run `git rev-parse --show-toplevel` and
   `git rev-parse --path-format=absolute --git-common-dir`. Confirm the top-level path is the
   intended registered checkout and the common directory matches Bloom's. A directory name
   or a branch name alone is not proof. Skip stale entries and check that no other session
   is using the candidate. A worktree lock can identify another session.
2. Run `git symbolic-ref --quiet --short HEAD` (exit 1 means detached), `git rev-parse HEAD`
   and `git --no-optional-locks status --short --branch --untracked-files=all`. Check that
   there is no Git operation in progress, except for a rebase you are explicitly resuming.
3. Compare the commit with the intended issue base or PR head as the recipe specifies.
   Inspect staged, unstaged and untracked changes and any local commits ahead of that
   base. Reuse only when you can account for them as this task's work. Leave any checkout
   with unrelated or unclear changes alone. If the required branch is checked out there,
   stop and report the path. Git allows one checkout of a branch at a time.

For each Codex command, set the tool's `workdir` to the selected checkout or pass its absolute
path with `git -C` or `pnpm --dir`. Target that path for edits too. In Claude Code, keep the
current checkout if it qualifies. Use `EnterWorktree` with `path` to enter a worktree under
`.claude/worktrees/`, including the one created by `pnpm worktree <n>`. From the main
checkout, entering a worktree outside that directory requires Claude Code's approval prompt.
From an active worktree, Claude Code only accepts targets under `.claude/worktrees/`.
For a verified external checkout in that case, use `git -C <path>`, `pnpm --dir <path>`, and
absolute paths for edits where the session has access. Use the same checkout for inspection,
edits and verification.
[Claude Code's EnterWorktree behavior](https://code.claude.com/docs/en/tools-reference#enterworktree-tool-behavior)

## Creating or resuming an issue worktree

`pnpm worktree <n>` is the creation path. [The script](../../scripts/worktree.ts) finds the main
checkout via the common Git directory, fetches `origin`, creates
`.claude/worktrees/issue-<n>` on `issue-<n>` from `origin/main` and installs with the frozen
lockfile. It does this even when invoked from a linked checkout. It refuses an occupied path
and does not select or resume worktrees. If the path exists, verify it using the checks above
before resuming. If installation fails after creation, check the new worktree and retry
`pnpm install --frozen-lockfile` there. If an unrelated checkout occupies the path and the
intended branch is free, use an unused path under `.claude/worktrees/` and
`git worktree add -b <issue-branch> <path> origin/main` after fetching. Install there.

## Selecting a PR worktree for edits

Read the open PR's head repository, branch and SHA from GitHub. For same-repository PRs,
prefer the verified checkout of that exact branch, whether current or elsewhere. For a fresh
start it must be clean at the PR head. For a resume, review the recorded starting head, local
commits and work in progress with the calling recipe before proceeding.

If the branch has no checkout, a clean, task-owned detached Codex checkout at the exact PR
head can be reused. Attach it with `git switch <branch>` if the local branch already points
at that SHA, or `git switch -c <branch> <pr-head>` if the local branch does not exist. Check
branch and SHA again after attaching. Otherwise create a linked checkout under
`.claude/worktrees/` using the verified local branch, or create the branch there at the exact
fetched PR head. A divergent local branch needs investigation before you use it. Do not
force a checkout, reset a branch or take over another session's checkout to make it fit.

## Managed permissions

The files in a worktree can be writable while its common Git directory or its per-worktree
Git directory is read-only. The worktree's `.git` file points to its per-worktree metadata.
`git rev-parse --path-format=absolute --git-dir --git-common-dir` shows both directories.
Listing worktrees, reading refs, showing diffs and using `git --no-optional-locks status`
work with read access. Plain file edits and checks that only read Git also work if allowed
by the checkout's other permissions.

Fetch (including the fetch in `pr:context`), branch creation or rename, switching branches,
staging, committing, rebasing and adding or removing a worktree write Git metadata. A push
can also update a local tracking ref. When the session blocks a required write, request
approval for the specific command and checkout through the tool's escalation mechanism
when available. This applies to wrapper recipes such as `pnpm worktree` and
`pnpm pr:rebase`, and to checks that write metadata, such as `pnpm check:quick`, which queues in the
shared Git folder.
An existing verified worktree in a writable location can avoid creating a worktree or attaching
a branch. It still shares the same Git metadata. If a required write remains blocked, report
the operation and path and resume in a session with the necessary access. Keep the main
checkout and other sessions' work intact.
