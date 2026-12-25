import { existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm worktree <issue number>
       pnpm worktree --prune-closed

<issue number> fetches origin, creates .claude/worktrees/issue-<n> inside the main checkout on a
new branch issue-<n> off origin/main and installs its dependencies with a frozen lockfile. The
path is gitignored and every check skips it, and an agent working there stays inside the repo
the session opened.

--prune-closed removes every linked worktree whose branch names an issue (issue-<n>, a
type/issue-<n>-slug branch or worktree-issue-<n>) when the issue is closed, the branch has
landed on origin/main (every commit is upstream, or its tip is the head of a merged PR, as a
squash merge leaves it) and the worktree is clean and is not the current checkout. It then runs
git worktree prune, deletes those branches and prints each keep or remove reason.`;

interface Deps {
  runner: Runner;
  exists: (path: string) => boolean;
  cwd: string;
}

interface Worktree {
  path: string;
  branch: string;
  issue: string;
}

const ISSUE_BRANCH = /(?:^|[/-])issue-(\d+)(?:-|$)/;

const realOrSame = (path: string) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

const attempt = (read: () => string) => {
  try {
    return read().trim();
  } catch {
    return null;
  }
};

function mainCheckout(runner: Runner, cwd: string) {
  const common = runner
    .text("git", [
      ...["-C", cwd, "rev-parse", "--path-format=absolute"],
      "--git-common-dir",
    ])
    .trim();
  return dirname(resolve(common));
}

function issueWorktrees(runner: Runner, root: string): Worktree[] {
  const blocks = runner
    .text("git", ["-C", root, "worktree", "list", "--porcelain"])
    .trim()
    .split("\n\n")
    .slice(1);
  return blocks.flatMap((block) => {
    const lines = block.split("\n");
    const path = lines
      .find((line) => line.startsWith("worktree "))
      ?.slice("worktree ".length);
    const branch = lines
      .find((line) => line.startsWith("branch refs/heads/"))
      ?.slice("branch refs/heads/".length);
    const issue = branch?.match(ISSUE_BRANCH)?.[1];
    return path && branch && issue ? [{ path, branch, issue }] : [];
  });
}

function landed(runner: Runner, root: string, branch: string) {
  const cherry = attempt(() =>
    runner.text("git", ["-C", root, "cherry", "origin/main", branch]),
  );
  if (cherry === null) return null;
  if (!cherry.split("\n").some((line) => line.startsWith("+"))) return true;
  const tip = attempt(() =>
    runner.text("git", ["-C", root, "rev-parse", branch]),
  );
  const heads = attempt(() =>
    runner.text("gh", [
      ...["pr", "list", "--repo", repo, "--head", branch],
      ...["--state", "merged", "--json", "headRefOid"],
      ...["--jq", ".[].headRefOid"],
    ]),
  );
  if (tip === null || heads === null) return null;
  return heads.split("\n").includes(tip);
}

function keepReason(
  { path, branch, issue }: Worktree,
  root: string,
  { runner, exists, cwd }: Deps,
) {
  const present = exists(path);
  if (present) {
    const here = realOrSame(cwd);
    const at = realOrSame(path);
    if (here === at || here.startsWith(`${at}/`))
      return "it is the current checkout";
    const status = attempt(() =>
      runner.text("git", ["-C", path, "status", "--porcelain"]),
    );
    if (status === null) return "its status could not be read";
    if (status) return "it has uncommitted changes";
  }
  const done = landed(runner, root, branch);
  if (done === null) return "its branch could not be compared with origin/main";
  if (!done)
    return "its branch has commits missing from origin/main and no merged PR at its tip";
  const state = attempt(() =>
    runner.text("gh", [
      ...["issue", "view", issue, "--repo", repo],
      ...["--json", "state", "--jq", ".state"],
    ]),
  );
  if (state === null) return `the state of #${issue} could not be read`;
  if (state !== "CLOSED") return `#${issue} is ${state.toLowerCase()}`;
  return null;
}

function pruneClosed(deps: Deps): Outcome {
  const { runner, exists } = deps;
  const root = mainCheckout(runner, deps.cwd);
  runner.text("git", ["-C", root, "fetch", "origin"]);
  const lines: string[] = [];
  const removed: Worktree[] = [];
  for (const worktree of issueWorktrees(runner, root)) {
    const reason = keepReason(worktree, root, deps);
    if (reason) {
      lines.push(`keep ${worktree.path}: ${reason}`);
      continue;
    }
    if (exists(worktree.path))
      runner.text("git", ["-C", root, "worktree", "remove", worktree.path]);
    removed.push(worktree);
    lines.push(
      `remove ${worktree.path}: #${worktree.issue} is closed, its branch is on origin/main and it is clean`,
    );
  }
  runner.text("git", ["-C", root, "worktree", "prune"]);
  for (const { branch } of removed)
    runner.text("git", ["-C", root, "branch", "-D", branch]);
  return {
    status: 0,
    stdout: lines.length ? lines.join("\n") : "No issue worktrees.",
  };
}

function createWorktree(ref: string, deps: Deps): Outcome {
  const { runner, exists } = deps;
  const issue = ref.replace(/^#/, "");
  if (!/^\d+$/.test(issue)) return { status: 2, stderr: usage };
  const root = mainCheckout(runner, deps.cwd);
  const path = join(root, ".claude", "worktrees", `issue-${issue}`);
  if (exists(path)) return { status: 1, stderr: `${path} already exists.` };
  runner.text("git", ["-C", root, "fetch", "origin"]);
  runner.text("git", [
    ...["-C", root, "worktree", "add", "-b", `issue-${issue}`],
    ...[path, "origin/main"],
  ]);
  runner.text("pnpm", [
    ...["--dir", path, "install"],
    ...["--frozen-lockfile", "--prefer-offline"],
  ]);
  return { status: 0, stdout: `Worktree ready: ${path}` };
}

export function worktree(args: string[], deps: Deps): Outcome {
  try {
    const [first] = args;
    if (args.length !== 1 || first === undefined)
      return { status: 2, stderr: usage };
    return first === "--prune-closed"
      ? pruneClosed(deps)
      : createWorktree(first, deps);
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main)
  await runCli(usage, (args) =>
    worktree(args, {
      runner: systemRunner,
      exists: existsSync,
      cwd: process.cwd(),
    }),
  );
