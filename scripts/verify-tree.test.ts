import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { checkPush, recordVerify } from "./verify-tree.ts";

const none = "0".repeat(40);
const passing = () => 0;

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
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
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

test("a commit of the tree that passed pushes, untracked files included (spawns git)", async (t) => {
  const { cwd, write, commit, push } = repository(t);
  write("second");
  write("new", "new.txt");

  expect((await recordVerify(cwd, "full", passing)).status).toBe(0);

  expect(push(commit()).status).toBe(0);
});

test("a failed verify keeps its exit code and its commit is refused (spawns git)", async (t) => {
  const { cwd, write, commit, push } = repository(t);
  write("second");
  expect((await recordVerify(cwd, "full", () => 3)).status).toBe(3);
  const sha = commit();

  const outcome = push(sha);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(sha.slice(0, 12));
  expect(outcome.stderr).toContain("pnpm verify");
});

test("a commit with an edit made after the pass is refused (spawns git)", async (t) => {
  const { cwd, write, commit, push } = repository(t);
  await recordVerify(cwd, "full", passing);
  write("edited");

  expect(push(commit()).status).toBe(1);
});

test("an edit made while verify runs fails verify and records nothing (spawns git)", async (t) => {
  const { cwd, write, commit, push } = repository(t);

  const outcome = await recordVerify(cwd, "full", () => {
    write("edited");
    return 0;
  });

  expect(outcome.status).toBe(1);

  expect(push(commit()).status).toBe(1);
});

test("a pass recorded in one worktree counts in another (spawns git)", async (t) => {
  const { parent, cwd, git, push } = repository(t);
  const other = join(parent, "other");
  git("worktree", "add", "-q", "--detach", other);

  await recordVerify(other, "full", passing);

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

test("recording a pass leaves the staged changes as they were (spawns git)", async (t) => {
  const { cwd, git, write } = repository(t);
  write("staged");
  git("add", "-A");
  write("unstaged");
  const before = git("status", "--porcelain");

  await recordVerify(cwd, "full", passing);

  expect(git("status", "--porcelain")).toBe(before);
});

async function markdownPass(t: TestContext, files: readonly string[]) {
  const repo = repository(t);
  repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
  for (const file of files) repo.write("# Text\n", file);
  expect((await recordVerify(repo.cwd, "markdown", passing)).status).toBe(0);
  return { ...repo, sha: repo.commit() };
}

test("a Markdown pass is enough for a diff that selects Markdown mode (spawns git)", async (t) => {
  const { push, sha } = await markdownPass(t, ["docs/a.md", "README.md"]);

  expect(push(sha)).toEqual({ status: 0 });
});

test("a Markdown pass is refused for a diff that selects full mode (spawns git)", async (t) => {
  const { cwd, push, sha } = await markdownPass(t, ["docs/a.md", "src/a.ts"]);

  const outcome = push(sha);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(
    "src/a.ts is outside the Markdown allowlist",
  );
  await recordVerify(cwd, "full", passing);
  expect(push(sha).status).toBe(0);
});

test("a Markdown pass is refused when an earlier unmerged commit needs full mode (spawns git)", async (t) => {
  const { cwd, git, write, commit, push } = repository(t);
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  write("code", "src/a.ts");
  commit();
  write("# Text\n", "docs/a.md");
  await recordVerify(cwd, "markdown", passing);

  expect(push(commit()).status).toBe(1);
});

test("a Markdown pass is refused when the diff cannot be classified (spawns git)", async (t) => {
  const { git, push, sha } = await markdownPass(t, ["docs/a.md"]);
  git("update-ref", "-d", "refs/remotes/origin/main");

  expect(push(sha).status).toBe(1);
});

test("a Markdown commit with no pass is refused (spawns git)", (t) => {
  const { git, write, commit, push } = repository(t);
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  write("# Text\n", "docs/a.md");

  const outcome = push(commit());

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("pnpm verify:markdown");
});
