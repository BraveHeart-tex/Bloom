import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

const usage = `Usage: node scripts/verify-tree.ts <start | pass | push>

Ties a push to a passing pnpm verify on the same files. package.json runs start before and pass
after \`pnpm verify\`, and the pre-push hook runs push.

  start   note the working tree \`pnpm verify\` is about to check
  pass    record that tree as passed, or exit 1 when a file changed while verify ran
  push    read the pre-push ref lines on stdin and exit 1 for a commit whose tree has no
          recorded pass; a deleted ref and a commit already on a remote need none

A tree is every file git tracks or would add, so verifying before committing counts. Passes are
kept in the git directory and shared by the repository's worktrees.`;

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

const startedFile = (cwd: string) =>
  gitPath(cwd, ["--git-path", "bloom-verify-started"]);

const passedFile = (cwd: string) =>
  join(gitPath(cwd, ["--git-common-dir"]), "bloom-verify-passed");

function workingTree(cwd: string) {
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

export function startVerify(cwd: string): Outcome {
  writeFileSync(startedFile(cwd), workingTree(cwd));
  return { status: 0 };
}

export function passVerify(cwd: string): Outcome {
  const tree = workingTree(cwd);
  if (readFileSync(startedFile(cwd), "utf8") !== tree) {
    return failed(
      new Error(
        "Files changed while pnpm verify ran, so this pass does not count. Run pnpm verify again with no edits in progress.",
      ),
    );
  }
  appendFileSync(passedFile(cwd), `${tree}\n`);
  return { status: 0, stdout: `pnpm verify passed for tree ${tree}.` };
}

export function checkPush(refs: string, cwd: string): Outcome {
  const passed = new Set(
    existsSync(passedFile(cwd))
      ? readFileSync(passedFile(cwd), "utf8").split("\n")
      : [],
  );
  const unverified = refs
    .split("\n")
    .flatMap((line) => line.split(" ")[1] ?? [])
    .filter((sha) => !/^0+$/.test(sha))
    .filter(
      (sha) => git(cwd, ["rev-list", "-1", sha, "--not", "--remotes"]) !== "",
    )
    .filter((sha) => !passed.has(git(cwd, ["rev-parse", `${sha}^{tree}`])));
  return unverified.length === 0
    ? { status: 0 }
    : failed(
        new Error(
          `Push refused: pnpm verify has not passed on the files in ${unverified.map((sha) => sha.slice(0, 12)).join(", ")}. Run pnpm verify on that commit and push once it exits 0.`,
        ),
      );
}

if (import.meta.main) {
  await runCli(usage, ([mode]) => {
    const cwd = process.cwd();
    switch (mode) {
      case "start":
        return startVerify(cwd);
      case "pass":
        return passVerify(cwd);
      case "push":
        return checkPush(readFileSync(0, "utf8"), cwd);
      case undefined:
      default:
        return failed(new Error(usage));
    }
  });
}
