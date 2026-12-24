import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { commandRunner, type Runner } from "./lib/runner.ts";
import { prContext, prDiff } from "./pr-context.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";
const head = "c".repeat(40);
const base = "b".repeat(40);

function pr(body: string, commits = { headRefOid: head, baseRefOid: base }) {
  return JSON.stringify({
    number: 7,
    title: "feat(#73): add x",
    state: "OPEN",
    url,
    ...commits,
    body,
    files: [
      { path: "apps/web/src/x.ts", additions: 30, deletions: 5 },
      { path: "apps/web/src/x.test.ts", additions: 80, deletions: 0 },
      {
        path: "apps/web/src/test-support/fake.ts",
        additions: 12,
        deletions: 0,
      },
      { path: "docs/spec/README.md", additions: 2, deletions: 2 },
      { path: "pnpm-lock.yaml", additions: 400, deletions: 10 },
    ],
    statusCheckRollup: [
      { name: "Full verify", conclusion: "SUCCESS", status: "COMPLETED" },
      {
        name: "Merge check",
        conclusion: "SUCCESS",
        startedAt: "2026-12-23T15:09:27Z",
      },
      {
        name: "Merge check",
        conclusion: "FAILURE",
        startedAt: "2026-12-23T15:06:31Z",
      },
      { name: "Deploy", conclusion: "", status: "IN_PROGRESS" },
      { context: "GitGuardian", state: "SUCCESS" },
    ],
  });
}

const sourceDiff =
  "diff --git a/apps/web/src/x.ts b/apps/web/src/x.ts\n+export const x = 1;";
const docsDiff =
  "diff --git a/docs/spec/README.md b/docs/spec/README.md\n+A rule.";
const diff = [
  sourceDiff,
  "diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml",
  "+  lock: bulk",
  docsDiff,
  "",
].join("\n");
const diffRoutes: Parameters<typeof fakeRunner>[0] = [
  ["gh pr view 7", pr("")],
  ["git fetch origin", ""],
  ["git merge-base", `${base}\n`],
  ["git diff-tree", diff],
];

test("prints each check's latest run, file kinds, net source lines, the linked issue, the description and the command for the diff, without printing it", () => {
  const body = "Complete Bloom issue: #73\n\n## Evidence\n\nHead commit: x\n";
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", pr(body)],
    ["git fetch origin", ""],
    [
      "gh issue view 73",
      JSON.stringify({
        title: "Add x",
        state: "OPEN",
        body: "## Acceptance criteria\n- [ ] x works\n",
      }),
    ],
  ]);

  const outcome = prContext("7", runner);

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toBe(
    [
      "# PR #7: feat(#73): add x",
      "",
      `OPEN ${url}`,
      `Head commit: ${head}`,
      "",
      "## Checks",
      "Full verify=SUCCESS, Merge check=SUCCESS, Deploy=IN_PROGRESS, GitGuardian=SUCCESS",
      "",
      "## Files",
      "source   +30 -5 apps/web/src/x.ts",
      "test     +80 -0 apps/web/src/x.test.ts",
      "test     +12 -0 apps/web/src/test-support/fake.ts",
      "docs     +2 -2 docs/spec/README.md",
      "excluded +400 -10 pnpm-lock.yaml",
      "Net source lines (split rule ~400): 25",
      "",
      "## Issue #73 (OPEN): Add x",
      "",
      "## Acceptance criteria",
      "- [ ] x works",
      "",
      "## Description",
      "",
      body.trim(),
      "",
      "Diff, limited to any files or folders added at the end: pnpm -s pr:context 7 --diff",
    ].join("\n"),
  );
  expect(calls.some((call) => call.line.includes("diff-tree"))).toBe(false);
});

test.each([
  {
    name: "every diff that is not excluded without paths",
    paths: [],
    expected: ["Omitted: pnpm-lock.yaml", "", sourceDiff, docsDiff],
  },
  {
    name: "one named file",
    paths: ["apps/web/src/x.ts"],
    expected: [sourceDiff],
  },
  {
    name: "a folder, with or without its trailing slash, and an excluded file",
    paths: ["docs/", "apps/web", "pnpm-lock.yaml"],
    expected: ["Omitted: pnpm-lock.yaml", "", sourceDiff, docsDiff],
  },
])("--diff prints $name", ({ paths, expected }) => {
  const { runner } = fakeRunner(diffRoutes);

  expect(prDiff("7", paths, runner)).toEqual({
    status: 0,
    stdout: expected.join("\n"),
  });
});

test("--diff fails naming each path that matches no changed file", () => {
  const { runner } = fakeRunner(diffRoutes);

  expect(prDiff("7", ["docs", "apps/web/src/x", "packages"], runner)).toEqual({
    status: 1,
    stderr: "No changed file matches: apps/web/src/x, packages",
  });
});

test("says so when the description links no issue", () => {
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", pr("No link here.")],
    ["git fetch origin", ""],
  ]);

  expect(prContext("7", runner).stdout).toContain(
    "## Issue\nNo `Complete Bloom issue: #<n>` line in the description.",
  );
  expect(calls.some((call) => call.line.includes("issue view"))).toBe(false);
});

test("reports a failed gh call", () => {
  const { runner } = fakeRunner([
    ["gh pr view 7", new Error("gh pr view failed: no pull request")],
  ]);

  expect(prContext("7", runner)).toEqual({
    status: 1,
    stderr: "gh pr view failed: no pull request",
  });
});

const commands = [
  { command: "pr:context <pr>", read: prContext },
  {
    command: "pr:context <pr> --diff",
    read: (selector: string, runner: Runner) => prDiff(selector, [], runner),
  },
];

test.each(commands)(
  "$command fails with git's error when the PR's commits cannot be fetched",
  ({ read }) => {
    const { runner } = fakeRunner([
      ["gh pr view 7", pr("")],
      ["git fetch origin", new Error("git fetch origin failed: not our ref")],
    ]);

    expect(read("7", runner)).toEqual({
      status: 1,
      stderr: "git fetch origin failed: not our ref",
    });
  },
);

describe("in a clone behind the PR's base", () => {
  let folder: string;
  let commits: { headRefOid: string; baseRefOid: string };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

  beforeAll(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), "bloom-pr-context-")));
    const origin = join(folder, "origin");
    mkdirSync(origin);
    git(origin, "init", "-q", "-b", "main");
    const commit = (files: Record<string, string[]>) => {
      for (const [path, lines] of Object.entries(files))
        writeFileSync(join(origin, path), `${lines.join("\n")}\n`);
      git(origin, "add", "-A");
      git(
        origin,
        ...["-c", "core.hooksPath=/dev/null", "-c", "user.name=Fixture"],
        ...["-c", "user.email=fixture@example.com", "commit", "-qm", "x"],
      );
      return git(origin, "rev-parse", "HEAD");
    };
    commit({
      "moved.ts": [
        "export const store = {",
        "  open() {",
        "    first();",
        "    if (ready) {",
        "      second();",
        "    }",
        "  },",
        "};",
      ],
      "reindented.ts": ["call(", "    one,", "      two,", ");"],
      "text.ts": ['export const text = "a b";'],
      "style.css": [".a .b {", "  color: red;", "}"],
      "config.yaml": ["a:", "  b:", "    c: 1"],
      "notes.md": ["- a", "  - b", "    - c"],
      "main.ts": ["export const version = 1;"],
    });
    git(folder, "clone", "-q", origin, "clone");
    commit({ "main.ts": ["export const version = 2;"] });
    git(origin, "switch", "-qc", "pr");
    const headRefOid = commit({
      "moved.ts": [
        "function open() {",
        "  first();",
        "  if (ready) {",
        "    second();",
        "  }",
        "}",
        "export const store = { open };",
      ],
      "reindented.ts": ["call(", "  one,", "    two,", ");"],
      "text.ts": ['export const text = "ab";'],
      "style.css": [".a.b {", "  color: red;", "}"],
      "config.yaml": ["a:", "  b:", "  c: 1"],
      "notes.md": ["- a", "  - b", "  - c"],
    });
    git(origin, "switch", "-q", "main");
    const baseRefOid = commit({ "main.ts": ["export const version = 3;"] });
    commits = { headRefOid, baseRefOid };
  });

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  const runnerIn = (cwd: string): Runner => {
    const system = commandRunner(cwd);
    const { runner } = fakeRunner([["gh pr view 7", pr("", commits)]]);
    return {
      ...system,
      text: (command, args) =>
        (command === "gh" ? runner : system).text(command, args),
    };
  };
  const diffOf = (...paths: string[]) => {
    const outcome = prDiff("7", paths, runnerIn(join(folder, "clone")));
    expect(outcome.stderr).toBeUndefined();
    return outcome.stdout ?? "";
  };
  const changedLines = (output: string) =>
    output.split("\n").filter((line) => /^[+-](?![+-]{2} )/.test(line));

  test.each(commands)(
    "$command brings the PR's head and base commits in, leaving the working tree and refs alone (spawns git)",
    ({ command, read }) => {
      const clone = join(folder, command.replace(/\W+/g, "-"));
      cpSync(join(folder, "clone"), clone, { recursive: true });
      writeFileSync(join(clone, "main.ts"), "local edit\n");
      const state = () => [
        git(clone, "status", "--porcelain", "--branch"),
        git(clone, "for-each-ref"),
        git(clone, "diff"),
      ];
      const before = state();
      const known = () =>
        git(clone, "cat-file", "--batch-all-objects", "--batch-check");
      expect(known()).not.toContain(commits.headRefOid);
      expect(known()).not.toContain(commits.baseRefOid);

      expect(read("7", runnerIn(clone)).status).toBe(0);

      expect(known()).toContain(commits.headRefOid);
      expect(known()).toContain(commits.baseRefOid);
      expect(state()).toEqual(before);
    },
  );

  test("--diff prints only the PR's own changes (spawns git)", () => {
    const output = diffOf();

    expect(output).toContain("diff --git a/moved.ts b/moved.ts");
    expect(output).not.toContain("main.ts");
  });

  test("--diff leaves out a code file's lines that only changed indent depth (spawns git)", () => {
    expect(changedLines(diffOf("moved.ts"))).toEqual([
      "-export const store = {",
      "-  open() {",
      "+function open() {",
      "-  },",
      "-};",
      "+}",
      "+export const store = { open };",
    ]);
  });

  test("--diff prints whitespace edits that carry meaning (spawns git)", () => {
    expect(
      changedLines(diffOf("text.ts", "style.css", "config.yaml", "notes.md")),
    ).toEqual([
      "-    c: 1",
      "+  c: 1",
      "-    - c",
      "+  - c",
      "-.a .b {",
      "+.a.b {",
      '-export const text = "a b";',
      '+export const text = "ab";',
    ]);
  });

  test("--diff names a code file whose only change is indent depth (spawns git)", () => {
    expect(diffOf("reindented.ts")).toBe(
      "Only the amount of whitespace changed: reindented.ts",
    );
  });
});
