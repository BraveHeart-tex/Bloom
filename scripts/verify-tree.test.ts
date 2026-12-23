import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { checkPush, passVerify, startVerify } from "./verify-tree.ts";

const none = "0".repeat(40);

function repository(t: TestContext) {
  const parent = realpathSync(
    mkdtempSync(join(tmpdir(), "bloom-verify-tree-")),
  );
  t.onTestFinished(() => {
    rmSync(parent, { recursive: true, force: true });
  });
  const cwd = join(parent, "repo");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();
  const write = (text: string, file = "file.txt") => {
    writeFileSync(join(cwd, file), text);
  };
  const commit = () => {
    git("add", "-A");
    git(
      ...["-c", "core.hooksPath=/dev/null", "-c", "user.name=Fixture"],
      ...["-c", "user.email=fixture@example.com"],
      ...["commit", "-q", "-m", "chore(#1): change"],
    );
    return git("rev-parse", "HEAD");
  };
  const push = (sha: string) =>
    checkPush(`refs/heads/x ${sha} refs/heads/x ${none}\n`, cwd);
  execFileSync("git", ["init", "-q", "-b", "main", cwd]);
  write("first");
  commit();
  return { parent, cwd, git, write, commit, push };
}

test("a commit of the tree that passed pushes, untracked files included (spawns git)", (t) => {
  const { cwd, write, commit, push } = repository(t);
  write("second");
  write("new", "new.txt");

  startVerify(cwd);
  expect(passVerify(cwd).status).toBe(0);

  expect(push(commit()).status).toBe(0);
});

test("a commit is refused when verify started but never passed (spawns git)", (t) => {
  const { cwd, write, commit, push } = repository(t);
  write("second");
  startVerify(cwd);
  const sha = commit();

  const outcome = push(sha);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(sha.slice(0, 12));
  expect(outcome.stderr).toContain("pnpm verify");
});

test("a commit with an edit made after the pass is refused (spawns git)", (t) => {
  const { cwd, write, commit, push } = repository(t);
  startVerify(cwd);
  passVerify(cwd);
  write("edited");

  expect(push(commit()).status).toBe(1);
});

test("an edit made while verify runs fails verify and records nothing (spawns git)", (t) => {
  const { cwd, write, commit, push } = repository(t);
  startVerify(cwd);
  write("edited");

  expect(passVerify(cwd).status).toBe(1);

  expect(push(commit()).status).toBe(1);
});

test("a pass recorded in one worktree counts in another (spawns git)", (t) => {
  const { parent, cwd, git, push } = repository(t);
  const other = join(parent, "other");
  git("worktree", "add", "-q", "--detach", other);

  startVerify(other);
  passVerify(other);

  expect(push(git("rev-parse", "HEAD")).status).toBe(0);
  expect(cwd).not.toBe(other);
});

test("deleting a branch and pushing a commit the remote has need no pass (spawns git)", (t) => {
  const { git, push } = repository(t);
  const sha = git("rev-parse", "HEAD");
  expect(push(sha).status).toBe(1);

  git("update-ref", "refs/remotes/origin/main", sha);

  expect(push(sha).status).toBe(0);
  expect(push(none).status).toBe(0);
});

test("recording a pass leaves the staged changes as they were (spawns git)", (t) => {
  const { cwd, git, write } = repository(t);
  write("staged");
  git("add", "-A");
  write("unstaged");
  const before = git("status", "--porcelain");

  startVerify(cwd);
  passVerify(cwd);

  expect(git("status", "--porcelain")).toBe(before);
});
