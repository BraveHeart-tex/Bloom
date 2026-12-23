import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { withHeadCommit } from "./pr-evidence-head.ts";

const usage = `Usage: pnpm pr:rebase <pr number|url|branch>

Rebases an open PR's branch on origin/main and updates the PR. It works in the worktree that
has the branch checked out, or checks the branch out into .claude/worktrees/pr-<n>. It refuses
uncommitted changes and a local branch that does not start with the PR's commits; local
commits after them, such as a fix for a semantic conflict, are pushed and named.

On a conflict it stops mid-rebase and prints the conflicted files and the commit being applied:
resolve them, \`git add\` them, run \`git -c core.editor=true rebase --continue\` in the
worktree, and run pnpm pr:rebase again. Once the branch is on origin/main it runs pnpm verify
and pnpm commit:check origin/main HEAD, pushes with a lease on the PR's last head, and sets the
PR description's \`## Evidence\` \`Head commit:\` to the pushed commit. A PR already on
origin/main is left untouched. Wait for the checks afterwards with pnpm pr:wait <n>.`;

interface PullRequest {
  number: number;
  url: string;
  state: string;
  isCrossRepository: boolean;
  headRefName: string;
  headRefOid: string;
  body: string;
  commits: { messageHeadline: string }[];
}

interface Deps {
  runner: Runner;
  exists: (path: string) => boolean;
  cwd: string;
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const tail = (text: string, count = 40) =>
  text.trimEnd().split("\n").slice(-count).join("\n");

function worktreeWith(runner: Runner, root: string, branch: string) {
  const blocks = runner
    .text("git", ["-C", root, "worktree", "list", "--porcelain"])
    .trim()
    .split("\n\n");
  for (const block of blocks) {
    const entries = block.split("\n");
    if (!entries.includes(`branch refs/heads/${branch}`)) continue;
    return entries
      .find((entry) => entry.startsWith("worktree "))
      ?.slice("worktree ".length);
  }
  return undefined;
}

async function openWorktree(pr: PullRequest, root: string, deps: Deps) {
  const { runner } = deps;
  const existing = worktreeWith(runner, root, pr.headRefName);
  if (existing) return existing;
  const path = join(root, ".claude", "worktrees", `pr-${String(pr.number)}`);
  if (deps.exists(path))
    throw new Error(`${path} exists but does not have ${pr.headRefName}.`);
  const local = await runner.run("git", [
    ...["-C", root, "show-ref", "--verify", "--quiet"],
    `refs/heads/${pr.headRefName}`,
  ]);
  runner.text(
    "git",
    local.status === 0
      ? ["-C", root, "worktree", "add", path, pr.headRefName]
      : [
          ...["-C", root, "worktree", "add", "--track", "-b", pr.headRefName],
          ...[path, `origin/${pr.headRefName}`],
        ],
  );
  return path;
}

function conflictStop(runner: Runner, path: string, pr: PullRequest): Outcome {
  const files = lines(
    runner.text("git", ["-C", path, "diff", "--name-only", "--diff-filter=U"]),
  );
  const commit = runner
    .text("git", ["-C", path, "log", "-1", "--format=%h %s", "REBASE_HEAD"])
    .trim();
  return {
    status: 1,
    stderr: [
      `Rebase of ${pr.headRefName} stopped in ${path} applying ${commit}.`,
      files.length
        ? `Conflicted files:\n${files.map((file) => `- ${file}`).join("\n")}`
        : "No conflicted files are left.",
      `Resolve, git add, run git -c core.editor=true rebase --continue there, then pnpm pr:rebase ${String(pr.number)} again.`,
    ].join("\n"),
  };
}

async function check(
  runner: Runner,
  path: string,
  args: string[],
): Promise<string | null> {
  const result = await runner.run("pnpm", ["--dir", path, ...args]);
  return result.status === 0
    ? null
    : `pnpm ${args.join(" ")} failed in ${path}; nothing was pushed.\n${tail(result.output)}`;
}

export async function prRebase(selector: string, deps: Deps): Promise<Outcome> {
  const { runner } = deps;
  try {
    const pr = JSON.parse(
      runner.text("gh", [
        ...["pr", "view", selector, "--json"],
        "number,url,state,isCrossRepository,headRefName,headRefOid,body,commits",
      ]),
    ) as PullRequest;
    if (pr.state !== "OPEN")
      throw new Error(`Pull request is not open: ${pr.url}`);
    if (pr.isCrossRepository)
      throw new Error(`${pr.url} comes from a fork; rebase it there.`);

    const common = runner
      .text("git", [
        ...["-C", deps.cwd, "rev-parse", "--path-format=absolute"],
        "--git-common-dir",
      ])
      .trim();
    const root = dirname(resolve(common));
    runner.text("git", ["-C", root, "fetch", "origin"]);
    const path = await openWorktree(pr, root, deps);

    const gitPath = (name: string) =>
      runner
        .text("git", [
          ...["-C", path, "rev-parse", "--path-format=absolute"],
          ...["--git-path", name],
        ])
        .trim();
    if (
      deps.exists(gitPath("rebase-merge")) ||
      deps.exists(gitPath("rebase-apply"))
    )
      return conflictStop(runner, path, pr);
    if (runner.text("git", ["-C", path, "status", "--porcelain"]).trim())
      throw new Error(`${path} has uncommitted changes.`);

    const head = () =>
      runner.text("git", ["-C", path, "rev-parse", "HEAD"]).trim();
    let added: string[] = [];
    if (head() !== pr.headRefOid) {
      const local = lines(
        runner.text("git", [
          ...["-C", path, "log", "--reverse", "--format=%s"],
          "origin/main..HEAD",
        ]),
      );
      const remote = pr.commits.map((commit) => commit.messageHeadline.trim());
      if (remote.some((subject, index) => local[index] !== subject)) {
        throw new Error(
          `${path} is at ${head()}, not the PR head ${pr.headRefOid}, and its commits differ from the PR's. Push or pull first.`,
        );
      }
      added = local.slice(remote.length);
    }

    const based = await runner.run("git", [
      ...["-C", path, "merge-base", "--is-ancestor"],
      ...["origin/main", "HEAD"],
    ]);
    if (based.status !== 0) {
      const rebase = await runner.run("git", [
        ...["-C", path, "rebase", "origin/main"],
      ]);
      if (rebase.status !== 0) return conflictStop(runner, path, pr);
    }
    const rebased = head();
    if (rebased === pr.headRefOid)
      return {
        status: 0,
        stdout: `${pr.url} is already on origin/main at ${rebased}; nothing pushed.`,
      };

    const evidence = evidenceRange(pr.body.split("\n"))
      ? withHeadCommit(pr.body, rebased, pr.url)
      : undefined;
    const problem =
      (await check(runner, path, ["verify"])) ??
      (await check(runner, path, ["commit:check", "origin/main", "HEAD"]));
    if (problem) return { status: 1, stderr: problem };

    const push = await runner.run("git", [
      ...["-C", path, "push"],
      `--force-with-lease=refs/heads/${pr.headRefName}:${pr.headRefOid}`,
      ...["origin", `HEAD:refs/heads/${pr.headRefName}`],
    ]);
    if (push.status !== 0)
      throw new Error(
        `Push of ${pr.headRefName} failed:\n${tail(push.output)}`,
      );

    const report = [
      `${pr.url}: rebased ${pr.headRefName} from ${pr.headRefOid} to ${rebased} in ${path}; pnpm verify passed and the push succeeded.`,
    ];
    if (added.length)
      report.push(
        `Also pushed commits the PR did not have:\n${added.map((subject) => `- ${subject}`).join("\n")}`,
      );
    if (evidence !== undefined) {
      if (evidence !== null)
        runner.text("gh", ["pr", "edit", pr.url, "--body-file", "-"], evidence);
      report.push(`Head commit set to ${rebased}.`);
    } else {
      report.push("The description has no ## Evidence section to refresh.");
    }
    report.push(`Next: pnpm pr:wait ${String(pr.number)} from ${path}.`);
    return { status: 0, stdout: report.join("\n") };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([selector, ...rest]) =>
    !selector || selector.startsWith("-") || rest.length
      ? failed(new Error(usage))
      : prRebase(selector, {
          runner: systemRunner,
          exists: existsSync,
          cwd: process.cwd(),
        }),
  );
}
