import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { workingTree } from "./working-tree.ts";

test("names every tracked and untracked file and leaves the index as it was (spawns git)", (t) => {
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
