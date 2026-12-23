import { expect, test } from "vitest";
import { fakeRunner } from "./test-support/fake-runner.ts";
import { worktree } from "./worktree.ts";

const root = "/work/bloom";
const tip = (branch: string) => `tip-of-${branch}`;

const trees = [
  { path: root, branch: "main" },
  { path: "/work/bloom-1", branch: "issue-1" },
  { path: "/work/bloom/.claude/worktrees/issue-2", branch: "worktree-issue-2" },
  { path: "/work/bloom-3", branch: "ci/issue-3-squashed" },
  { path: "/work/bloom-4", branch: "issue-4" },
  { path: "/work/bloom-5", branch: "issue-5" },
  { path: "/work/bloom-6", branch: "issue-6" },
  { path: "/work/bloom-7", branch: "feat/issue-7-here" },
  { path: "/work/bloom-8", branch: "issue-8" },
  { path: "/work/scratch", branch: "spike" },
];

const listing = [
  ...trees.map(
    ({ path, branch }) =>
      `worktree ${path}\nHEAD ${tip(branch)}\nbranch refs/heads/${branch}`,
  ),
  "worktree /work/detached\nHEAD abc\ndetached",
].join("\n\n");

const unpushed = new Set(["ci/issue-3-squashed", "issue-4"]);
const merged: Record<string, string> = {
  "ci/issue-3-squashed": tip("ci/issue-3-squashed"),
};
const dirty = new Set(["/work/bloom-5"]);
const states: Record<string, string> = { 6: "OPEN" };
const missing = new Set(["/work/bloom-8"]);

function setup(cwd = root) {
  const fake = fakeRunner([
    ["rev-parse --path-format=absolute", `${root}/.git\n`],
    ["fetch origin", ""],
    ["worktree list --porcelain", listing],
    [
      "status --porcelain",
      ({ args }) => (dirty.has(args[1] ?? "") ? " M draft.ts\n" : ""),
    ],
    [
      "cherry origin/main",
      ({ args }) => (unpushed.has(args[4] ?? "") ? "+ abc\n" : "- def\n"),
    ],
    ["git -C /work/bloom rev-parse", ({ args }) => `${tip(args[3] ?? "")}\n`],
    [
      "gh pr list",
      ({ args }) => `${merged[args[args.indexOf("--head") + 1] ?? ""] ?? ""}\n`,
    ],
    ["gh issue view", ({ args }) => `${states[args[2] ?? ""] ?? "CLOSED"}\n`],
    ["worktree remove", ""],
    ["worktree prune", ""],
    ["branch -D", ""],
  ]);
  const outcome = worktree(["--prune-closed"], {
    runner: fake.runner,
    exists: (path) => !missing.has(path),
    cwd,
  });
  return { ...fake, outcome };
}

const removedPaths = (lines: string[]) =>
  lines
    .filter((line) => line.includes("worktree remove"))
    .map((line) => line.split(" ").at(-1));
const deletedBranches = (lines: string[]) =>
  lines
    .filter((line) => line.includes("branch -D"))
    .map((line) => line.split(" ").at(-1));

test("prunes closed, landed, clean issue worktrees and their branches", () => {
  const { outcome, calls } = setup("/work/bloom-7/apps");
  const lines = calls.map((call) => call.line);

  expect(outcome.status).toBe(0);
  expect(removedPaths(lines)).toEqual([
    "/work/bloom-1",
    "/work/bloom/.claude/worktrees/issue-2",
    "/work/bloom-3",
  ]);
  expect(deletedBranches(lines)).toEqual([
    "issue-1",
    "worktree-issue-2",
    "ci/issue-3-squashed",
    "issue-8",
  ]);
  expect(lines.indexOf("git -C /work/bloom worktree prune")).toBeLessThan(
    lines.findIndex((line) => line.includes("branch -D")),
  );
});

test.each([
  [
    "/work/bloom-4",
    "its branch has commits missing from origin/main and no merged PR at its tip",
  ],
  ["/work/bloom-5", "it has uncommitted changes"],
  ["/work/bloom-6", "#6 is open"],
  ["/work/bloom-7", "it is the current checkout"],
])("keeps %s and names the reason: %s", (path, reason) => {
  const { outcome } = setup("/work/bloom-7/apps");

  expect(outcome.stdout?.split("\n")).toContain(`keep ${path}: ${reason}`);
});

test("leaves the main checkout, detached and non-issue worktrees alone", () => {
  const { outcome } = setup();

  expect(outcome.stdout).not.toMatch(/\/work\/bloom:|scratch|detached/);
});

test("clears a worktree missing from disk through git worktree prune", () => {
  const { outcome, calls } = setup();

  expect(outcome.stdout).toContain("remove /work/bloom-8: #8 is closed");
  expect(removedPaths(calls.map((call) => call.line))).not.toContain(
    "/work/bloom-8",
  );
});

test("creates .claude/worktrees/issue-<n> on issue-<n> off origin/main and installs it", () => {
  const { runner, calls } = fakeRunner([
    ["rev-parse --path-format=absolute", `${root}/.git\n`],
    ["fetch origin", ""],
    ["worktree add", ""],
    ["pnpm --dir", ""],
  ]);

  const outcome = worktree(["#42"], {
    runner,
    exists: () => false,
    cwd: root,
  });

  expect(outcome).toEqual({
    status: 0,
    stdout: "Worktree ready: /work/bloom/.claude/worktrees/issue-42",
  });
  expect(calls.map((call) => call.line).slice(1)).toEqual([
    "git -C /work/bloom fetch origin",
    "git -C /work/bloom worktree add -b issue-42 /work/bloom/.claude/worktrees/issue-42 origin/main",
    "pnpm --dir /work/bloom/.claude/worktrees/issue-42 install --frozen-lockfile --prefer-offline",
  ]);
});

test.each([[[]], [["abc"]], [["1", "2"]]])(
  "refuses %j with the usage",
  (args) => {
    const { runner } = fakeRunner([
      ["rev-parse --path-format=absolute", `${root}/.git\n`],
    ]);

    const outcome = worktree(args, { runner, exists: () => false, cwd: root });

    expect(outcome.status).toBe(2);
    expect(outcome.stderr).toMatch(/^Usage: pnpm worktree/);
  },
);

test("refuses a worktree path that already exists", () => {
  const { runner, calls } = fakeRunner([
    ["rev-parse --path-format=absolute", `${root}/.git\n`],
  ]);

  const outcome = worktree(["42"], { runner, exists: () => true, cwd: root });

  expect(outcome).toEqual({
    status: 1,
    stderr: "/work/bloom/.claude/worktrees/issue-42 already exists.",
  });
  expect(calls).toHaveLength(1);
});
