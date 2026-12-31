import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { commandRunner } from "./lib/runner.ts";
import { selectMode } from "./verify-mode.ts";

export const usage = `Usage: node scripts/verify-tree.ts push

Ties a push to a passing pnpm verify or pnpm verify:markdown on the same files. Both record the
tree they checked. The pre-push hook runs push, which reads the ref lines on stdin and exits 1 for
a commit whose tree has neither a full pass, nor a Markdown pass while the commit's diff from its
merge base with origin/main selects Markdown mode (pnpm verify:mode). A deleted ref and a commit
already on a remote need no pass.

A tree is every file git tracks or would add, so verifying before committing counts. Passes are
kept in the git directory and shared by the repository's worktrees.`;

const recipes = { full: "pnpm verify", markdown: "pnpm verify:markdown" };
type Mode = keyof typeof recipes;

function git(cwd: string, args: readonly string[], index?: string) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...(index === undefined
      ? {}
      : { env: { ...process.env, GIT_INDEX_FILE: index } }),
  }).trim();
}

const gitPath = (cwd: string, args: readonly string[]) =>
  git(cwd, ["rev-parse", "--path-format=absolute", ...args]);

const passedFile = (cwd: string, mode: Mode) =>
  join(
    gitPath(cwd, ["--git-common-dir"]),
    mode === "full" ? "bloom-verify-passed" : "bloom-verify-passed-markdown",
  );

export function workingTree(cwd: string) {
  const root = gitPath(cwd, ["--show-toplevel"]);
  const scratch = mkdtempSync(join(tmpdir(), "bloom-index-"));
  try {
    const index = join(scratch, "index");
    const current = gitPath(cwd, ["--git-path", "index"]);
    if (existsSync(current)) copyFileSync(current, index);
    git(root, ["add", "--all"], index);
    return git(root, ["write-tree"], index);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export async function recordVerify(
  cwd: string,
  mode: Mode,
  check: (assertUnchanged: () => void) => number | Promise<number>,
): Promise<Outcome> {
  const recipe = recipes[mode];
  const tree = workingTree(cwd);
  const assertUnchanged = () => {
    if (workingTree(cwd) !== tree)
      throw new Error(
        `Files changed while ${recipe} ran, so this pass does not count. Run ${recipe} again with no edits in progress.`,
      );
  };
  try {
    const status = await check(assertUnchanged);
    if (status !== 0) return { status };
    assertUnchanged();
  } catch (error) {
    return failed(error);
  }
  appendFileSync(passedFile(cwd, mode), `${tree}\n`);
  return { status: 0, stdout: `${recipe} passed for tree ${tree}.` };
}

function passes(cwd: string, mode: Mode) {
  const file = passedFile(cwd, mode);
  return new Set(
    existsSync(file) ? readFileSync(file, "utf8").split("\n") : [],
  );
}

function pushMode(sha: string, cwd: string) {
  let base: string | undefined;
  try {
    base = git(cwd, ["rev-parse", "--verify", "refs/remotes/origin/main"]);
  } catch {
    base = undefined;
  }
  return selectMode(
    { event: "pull_request", base, head: sha },
    commandRunner(cwd),
  );
}

export function checkPush(refs: string, cwd: string): Outcome {
  const full = passes(cwd, "full");
  const markdown = passes(cwd, "markdown");
  const problems = refs
    .split("\n")
    .flatMap((line) => line.split(" ")[1] ?? [])
    .filter((sha) => !/^0+$/.test(sha))
    .filter(
      (sha) => git(cwd, ["rev-list", "-1", sha, "--not", "--remotes"]) !== "",
    )
    .flatMap((sha) => {
      const tree = git(cwd, ["rev-parse", `${sha}^{tree}`]);
      if (full.has(tree)) return [];
      const { mode, reason } = pushMode(sha, cwd);
      if (mode === "markdown" && markdown.has(tree)) return [];
      return [
        `Push refused: ${recipes[mode]} has not passed on the files in ${sha.slice(0, 12)}, which needs it (${reason}). Run ${recipes[mode]} on that commit and push once it exits 0.`,
      ];
    });
  return problems.length === 0
    ? { status: 0 }
    : failed(new Error(problems.join("\n")));
}

if (import.meta.main) {
  await runCli(usage, ([mode, ...rest]) =>
    mode === "push" && rest.length === 0
      ? checkPush(readFileSync(0, "utf8"), process.cwd())
      : failed(new Error(usage)),
  );
}
