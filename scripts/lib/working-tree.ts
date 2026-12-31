import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
