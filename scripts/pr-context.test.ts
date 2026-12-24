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

const mergeBase = "a".repeat(40);
const listed = [
  { path: "apps/web/src/x.ts", additions: 30, deletions: 5 },
  { path: "apps/web/src/x.test.ts", additions: 80, deletions: 0 },
  { path: "apps/web/src/test-support/fake.ts", additions: 12, deletions: 0 },
  { path: "docs/spec/README.md", additions: 2, deletions: 2 },
  { path: "pnpm-lock.yaml", additions: 400, deletions: 10 },
];

function pr(
  body: string,
  commits = { headRefOid: head, baseRefOid: base },
  files = listed,
) {
  return JSON.stringify({
    number: 7,
    title: "feat(#73): add x",
    state: "OPEN",
    url,
    ...commits,
    body,
    files,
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

type Routes = Parameters<typeof fakeRunner>[0];
const nameStatus = (changes: readonly (readonly [string, string])[]) =>
  changes.map((change) => `${change.join("\0")}\0`).join("");
const commitRoutes = (
  changes: readonly (readonly [string, string])[] = listed.map(({ path }) => [
    "M",
    path,
  ]),
): Routes => [
  ["git fetch origin", ""],
  [`git merge-base ${base} ${head}`, `${mergeBase}\n`],
  [
    `git diff --name-status -z --no-renames ${mergeBase} ${head}`,
    nameStatus(changes),
  ],
];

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
const diffRoutes: Routes = [
  ["gh pr view 7", pr("")],
  ["git fetch origin", ""],
  ["git merge-base", `${base}\n`],
  ["git diff-tree", diff],
];

test("prints each check's latest run, file kinds, net source lines, the linked issue, the description and the command for the diff, without printing it", () => {
  const body = "Complete Bloom issue: #73\n\n## Evidence\n\nHead commit: x\n";
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", pr(body)],
    ...commitRoutes(),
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
      "docs     +2 -2 docs/spec/README.md [high-risk]",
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
    ...commitRoutes(),
  ]);

  expect(prContext("7", runner).stdout).toContain(
    "## Issue\nNo `Complete Bloom issue: #<n>` line in the description.",
  );
  expect(calls.some((call) => call.line.includes("issue view"))).toBe(false);
});

describe("marks in ## Files", () => {
  const marksOf = (
    changes: readonly (readonly [string, string])[],
    { body = "", contents = [] }: { body?: string; contents?: Routes } = {},
  ) => {
    const files = changes.map(([, path]) => ({
      path,
      additions: 1,
      deletions: 1,
    }));
    const { runner } = fakeRunner([
      ["gh pr view 7", pr(body, undefined, files)],
      ...commitRoutes(changes),
      ...contents,
    ]);
    const outcome = prContext("7", runner);
    expect(outcome.stderr).toBeUndefined();
    return (outcome.stdout ?? "")
      .split("\n")
      .flatMap((line) => /\+1 -1 (.+)$/.exec(line)?.[1] ?? []);
  };
  const manifest = (scripts: object, dependencies: object) =>
    JSON.stringify({ scripts, dependencies });

  test("mark guardrail files, and a package.json only when its scripts change since the merge base", () => {
    expect(
      marksOf(
        [
          ["M", "eslint.config.js"],
          ["A", ".github/workflows/new.yml"],
          ["M", "package.json"],
          ["M", "apps/web/package.json"],
          ["M", "scripts/pr-context.ts"],
        ],
        {
          contents: [
            [`git show ${mergeBase}:package.json`, manifest({ a: "1" }, {})],
            [`git show ${head}:package.json`, manifest({ a: "2" }, {})],
            [
              `git show ${mergeBase}:apps/web/package.json`,
              manifest({ a: "1" }, { x: "1" }),
            ],
            [
              `git show ${head}:apps/web/package.json`,
              manifest({ a: "1" }, { x: "2" }),
            ],
          ],
        },
      ),
    ).toEqual([
      "eslint.config.js [guardrail: undeclared]",
      ".github/workflows/new.yml [guardrail: undeclared]",
      "package.json [guardrail: undeclared]",
      "apps/web/package.json",
      "scripts/pr-context.ts",
    ]);
  });

  test("mark high-risk files, with both marks on a file that is also a guardrail", () => {
    const highRisk = [
      "apps/api/migrations/0009_x.sql",
      "apps/api/wrangler.jsonc",
      "apps/api/src/security-headers.ts",
      "packages/contracts/src/index.ts",
      "apps/web/src/local/databases.ts",
      "docs/adr/0001-x.md",
      "docs/spec/testing.md",
    ];
    const unmarked = [
      "apps/api/src/security-headers.test.ts",
      "apps/web/src/local/databases.test.ts",
      "docs/agents/testing.md",
      "docs/spec-notes.md",
    ];

    expect(
      marksOf(
        [...highRisk, "outbound.json", ...unmarked].map((path) => ["M", path]),
      ),
    ).toEqual([
      ...highRisk.map((path) => `${path} [high-risk]`),
      "outbound.json [guardrail: undeclared, high-risk]",
      ...unmarked,
    ]);
  });

  test("say whether the description's Guardrail changes: list declares each guardrail file", () => {
    expect(
      marksOf(
        [
          ["M", "knip.json"],
          ["M", ".husky/pre-push"],
        ],
        {
          body: "Edits .husky/pre-push.\n\nGuardrail changes:\n- `knip.json`: new entry\n",
        },
      ),
    ).toEqual([
      "knip.json [guardrail: declared]",
      ".husky/pre-push [guardrail: undeclared]",
    ]);
  });

  test("name a marked path GitHub does not list, such as a rename's old path", () => {
    const { runner } = fakeRunner([
      [
        "gh pr view 7",
        pr("", undefined, [
          { path: "scripts/lint/rule.js", additions: 0, deletions: 0 },
        ]),
      ],
      ...commitRoutes([
        ["D", "scripts/eslint/rule.js"],
        ["D", "scripts/old.ts"],
        ["A", "scripts/lint/rule.js"],
      ]),
    ]);

    expect(prContext("7", runner).stdout).toContain(
      [
        "source   +0 -0 scripts/lint/rule.js",
        "unlisted scripts/eslint/rule.js [guardrail: undeclared]",
        "Net source lines",
      ].join("\n"),
    );
  });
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
