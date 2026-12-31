import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { workingTree } from "./working-tree.ts";

function repository(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "bloom-working-tree-"));
  t.onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  const write = (file: string, text: string) => {
    writeFileSync(join(cwd, file), text);
  };
  git("init", "-q");
  return { cwd, git, write };
}

test("names every tracked and untracked file and leaves the index as it was (spawns git)", (t) => {
  const { cwd, git, write } = repository(t);
  write("file.txt", "staged");
  git("add", "-A");
  write("file.txt", "unstaged");
  write("new.txt", "new");
  const before = git("status", "--porcelain");

  const tree = workingTree(cwd);

  expect(git("status", "--porcelain")).toBe(before);
  expect(git("show", `${tree}:file.txt`)).toBe("unstaged");
  expect(git("show", `${tree}:new.txt`)).toBe("new");
});

test("sees an edit of the same size and second as the staged file (spawns git)", (t) => {
  const { cwd, git, write } = repository(t);
  const second = 1_700_000_000;
  const stamp = (file: string) => {
    utimesSync(join(cwd, file), second, second);
  };
  git("config", "core.trustctime", "false");
  write("file.txt", "old");
  stamp("file.txt");
  git("add", "-A");
  stamp(".git/index");
  write("file.txt", "new");
  stamp("file.txt");

  expect(git("show", `${workingTree(cwd)}:file.txt`)).toBe("new");
});
