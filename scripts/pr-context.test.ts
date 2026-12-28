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
import { prContext, prDiff, prShow, runPrContext } from "./pr-context.ts";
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
  checks: readonly object[] = [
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
) {
  return JSON.stringify({
    number: 7,
    title: "feat(#73): add x",
    state: "OPEN",
    url,
    ...commits,
    body,
    files,
    statusCheckRollup: checks,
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
      `# [PR #7: feat(#73): add x](${url})`,
      "",
      "OPEN",
      `Head commit: ${head}`,
      `File links: https://github.com/BraveHeart-tex/Bloom/blob/${head}/<path>#L<line>`,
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

describe("output over the limit", () => {
  const added = (path: string, lines: string[]) =>
    [
      `diff --git a/${path} b/${path}`,
      `+++ b/${path}`,
      `@@ -0,0 +1,${String(lines.length)} @@`,
      ...lines.map((line) => `+${line}`),
      "",
    ].join("\n");
  const numbered = (count: number, name: string) =>
    Array.from(
      { length: count },
      (_, index) => `${name} ${String(index + 1)} ${"x".repeat(80)}`,
    );
  const small = added("a.md", numbered(50, "a"));
  const medium = added("b.md", numbered(80, "b"));
  const large = added("dir/$id.md", numbered(400, "c"));
  const longLine = added("d.md", ["y".repeat(30_000), "last"]);

  const pagesOf = (args: string[], routes: Routes) => {
    const { runner } = fakeRunner(routes);
    const pages: string[] = [];
    let next: string[] | undefined = args;
    while (next) {
      const { stdout = "", stderr } = runPrContext(next, runner);
      expect(stderr).toBeUndefined();
      const pnpmLine = `$ node scripts/pr-context.ts ${next.join(" ")}\n`;
      expect(`${pnpmLine}${stdout}\n`.length).toBeLessThanOrEqual(12_000);
      expect(pages.length).toBeLessThan(20);
      pages.push(stdout);
      next = /\nRest of the output: pnpm -s pr:context (.+)$/
        .exec(stdout)?.[1]
        ?.split(" ")
        .map((word) => word.replace(/^'(.*)'$/, "$1"));
    }
    return pages;
  };
  const joined = (pages: string[]) =>
    pages
      .map((page) =>
        page
          .replace(/^Continues .+\n\n/, "")
          .replace(/\nRest of the output: .+$/, ""),
      )
      .join("");
  const routesFor = (diff: string): Routes => [
    ["gh pr view 7", pr("")],
    ["git fetch origin", ""],
    ["git merge-base", `${base}\n`],
    ["git diff-tree", diff],
  ];

  test.each([
    { name: "every file", paths: [], files: [small, medium, large, longLine] },
    {
      name: "named files, one with a character the shell expands",
      paths: ["dir/$id.md", "d.md"],
      files: [large, longLine],
    },
  ])(
    "--diff reaches every changed line of $name through the commands it prints",
    ({ paths, files }) => {
      const pages = pagesOf(
        ["7", "--diff", ...paths],
        routesFor([small, medium, large, longLine].join("")),
      );

      expect(pages.length).toBeGreaterThan(3);
      expect(joined(pages)).toBe(files.join("").trim());
    },
  );

  test("--diff stops after a whole file, and names the file and line a later page starts at", () => {
    const pages = pagesOf(
      ["7", "--diff"],
      routesFor([small, medium, large].join("")),
    );

    expect(pages[0]).toMatch(/\+b 80 x+\n\nRest of the output: /);
    expect(pages[1]).toMatch(/^diff --git a\/dir\/\$id\.md/);
    const [, line, first] =
      /^Continues dir\/\$id\.md at line (\d+)\.\n\n\+c (\d+) /.exec(
        pages[2] ?? "",
      ) ?? [];
    expect(line).toBeDefined();
    expect(line).toBe(first);
  });

  test("--diff does not stop after the names of excluded files alone", () => {
    const lockfile = "diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml\n+x\n";
    const pages = pagesOf(["7", "--diff"], routesFor(lockfile + large));

    expect(pages[0]).toContain("Omitted: pnpm-lock.yaml\n\ndiff --git");
    expect(pages[0]?.length).toBeGreaterThan(11_000);
  });

  test("--show reaches every line of a file through the commands it prints", () => {
    const lines = numbered(300, "line");
    const pages = pagesOf(
      ["7", "--show", "docs/x.md"],
      [
        ...routesFor(""),
        [`git cat-file blob ${head}:docs/x.md`, `${lines.join("\n")}\n`],
      ],
    );

    expect(pages.length).toBeGreaterThan(1);
    expect(joined(pages)).toBe(
      lines.map((line, index) => `${String(index + 1)}\t${line}`).join("\n"),
    );
  });

  test("--show reaches every line of several targets, and names the file a later page continues", () => {
    const files = {
      "a.md": numbered(200, "a"),
      "dir/$id.md": numbered(200, "b"),
    };
    const pages = pagesOf(
      ["7", "--show", "a.md", "dir/$id.md:11-200"],
      [
        ...routesFor(""),
        ...Object.entries(files).map(([path, lines]): Routes[number] => [
          `git cat-file blob ${head}:${path}`,
          `${lines.join("\n")}\n`,
        ]),
      ],
    );
    const shown = (lines: string[], first: number) =>
      lines
        .map((line, index) => `${String(index + 1)}\t${line}`)
        .slice(first - 1)
        .join("\n");

    expect(joined(pages)).toBe(
      `==> a.md <==\n${shown(files["a.md"], 1)}\n\n==> dir/$id.md:11-200 <==\n${shown(files["dir/$id.md"], 11)}`,
    );
    expect(pages[1]).toMatch(/^Continues a\.md\.\n\n\d+\ta /);
    expect(pages.at(-1)).toMatch(
      /^Continues dir\/\$id\.md:11-200\.\n\n\d+\tb /,
    );
  });

  test.each([
    { name: "--show without a target", args: ["7", "--show"] },
    { name: "--from without --diff or --show", args: ["7", "--from", "5"] },
    {
      name: "a --from that is no offset",
      args: ["7", "--diff", "--from", "x"],
    },
    { name: "a path without --diff", args: ["7", "docs"] },
    { name: "--diff with --show", args: ["7", "--diff", "--show", "a.md"] },
  ])("prints the usage for $name", ({ args }) => {
    const { runner, calls } = fakeRunner([]);

    expect(runPrContext(args, runner).stderr).toContain("Usage:");
    expect(calls).toEqual([]);
  });

  test("fails when --from is past the end, as after a push that shortened the diff", () => {
    const { runner } = fakeRunner(routesFor(small));

    expect(
      runPrContext(["7", "--diff", "--from", "99999"], runner).stderr,
    ).toContain("--from 99999 is past the end");
  });
});

describe("--diff of a Markdown file", () => {
  const times = (count: number, word: string) =>
    `${word} `.repeat(count).trim();
  const same = (word: string) => times(60, word);
  const fileDiff = (path: string, lines: readonly string[]) =>
    [
      `diff --git a/${path} b/${path}`,
      `--- a/${path}`,
      `+++ b/${path}`,
      "@@ -40,9 +40,9 @@ Heading",
      ...lines,
      "",
    ].join("\n");
  const read = (diff: string, ...args: string[]) => {
    const { stdout, stderr } = runPrContext(
      ["7", "--diff", ...args],
      runnerFor(diff),
    );
    expect(stderr).toBeUndefined();
    return stdout ?? "";
  };
  const runnerFor = (diff: string) =>
    fakeRunner([
      ["gh pr view 7", pr("")],
      ["git fetch origin", ""],
      ["git merge-base", `${base}\n`],
      ["git diff-tree -p -M -U1 ", diff],
      ["git diff-tree", diff.replace("@@ Heading\n", "@@ Heading\n wide\n")],
    ]).runner;
  const linesOf = (lines: readonly string[], path = "docs/a.md") =>
    read(fileDiff(path, lines)).split("\n").slice(4);

  test("cuts long unchanged text, in changed lines and around them, and says how much", () => {
    expect(
      linesOf([
        ` ${same("above")}`,
        `-${same("left")} old words, ${same("right")}`,
        `+${same("left")} new, longer words, ${same("right")}`,
        " short",
      ]),
    ).toEqual([
      ` ${times(10, "above")}[... 241 cut ...]${times(10, "above")}`,
      `-${times(12, "left")}[... 181 cut ...]${times(12, "left")} old words, ${times(9, "right")}[... 247 cut ...]${times(10, "right")}`,
      `+${times(12, "left")}[... 181 cut ...]${times(12, "left")} new, longer words, ${times(9, "right")}[... 247 cut ...]${times(10, "right")}`,
      " short",
    ]);
  });

  test("prints short unchanged text without spaces, such as a link target", () => {
    const lines = [
      " https://example.com/a/long/enough/path",
      "-[old](../../docs/agents/testing.md#tiers)",
      "+[new](../../docs/agents/testing.md#tiers)",
    ];

    expect(linesOf(lines)).toEqual(lines);
  });

  test("prints every added and removed word, and whole new and removed lines in full", () => {
    const words = (name: string, count = 40) =>
      Array.from({ length: count }, (_, i) => `${name}${String(i)}`).join(" ");
    const lines = linesOf([
      `-${same("kept")} ${words("gone")}`,
      `-${words("dropped")}`,
      "-",
      `+${words("intro")} ${same("kept")}`,
      `+${words("fresh")}`,
      `+[-${words("marked")}-]{+${words("plus")}+}`,
      " end",
      `-${words("alone")}`,
      "\\ No newline at end of file",
    ]);

    expect(lines).toEqual([
      expect.stringMatching(
        new RegExp(`^-kept .*cut.* kept ${words("gone")}$`),
      ),
      `-${words("dropped")}`,
      "-",
      expect.stringMatching(
        new RegExp(`^\\+${words("intro")} kept .*cut.* kept$`),
      ),
      `+${words("fresh")}`,
      `+[-${words("marked")}-]{+${words("plus")}+}`,
      " end",
      `-${words("alone")}`,
      "\\ No newline at end of file",
    ]);
  });

  test.each([
    { name: "indent", before: "- item", after: "  - item" },
    { name: "trailing spaces", before: "item", after: "item  " },
    { name: "spaces inside a line", before: "a  b", after: "a b" },
  ])("shows a line where only the $name changed", ({ before, after }) => {
    expect(linesOf([`-${before}`, `+${after}`])).toEqual([
      `-${before}`,
      `+${after}`,
    ]);
  });

  test("shows the paragraphs of a rewrite too large to compare in full", () => {
    const rewrite = ["-", "+"].flatMap((sign) =>
      Array.from({ length: 30 }, () => `${sign}${same("text")}`),
    );

    expect(read(fileDiff("docs/a.md", rewrite))).toContain(
      `\n-${same("text")}\n`,
    );
  });

  test.each(["config.yaml", "src/a.ts"])("leaves %s uncut", (path) => {
    const lines = [
      ` ${same("above")}`,
      `-${same("left")} old`,
      `+${same("left")} new`,
    ];

    expect(linesOf(lines, path)).toEqual([" wide", ...lines]);
  });

  test("names the line a later page starts at", () => {
    const paragraphs = Array.from({ length: 80 }, (_, index) => [
      `-${same("left")} old ${String(index)}`,
      `+${same("left")} line ${String(index + 40)}`,
    ]).flat();
    const diff = fileDiff("docs/a.md", paragraphs);

    const from = /--from (\d+)$/.exec(read(diff))?.[1] ?? "";
    const [, line, next] =
      /^Continues docs\/a\.md at line (\d+)\.\n\n(?:-.*\n)*\+.* line (\d+)\n/.exec(
        read(diff, "--from", from),
      ) ?? [];

    expect(line).toBeDefined();
    expect(line).toBe(next);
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

describe("a failed verify run", () => {
  const runs = "https://github.com/BraveHeart-tex/Bloom/actions/runs";
  const verifyJob = (run: number, name: string, conclusion: string) => ({
    name,
    conclusion,
    status: conclusion ? "COMPLETED" : "IN_PROGRESS",
    startedAt: "2026-12-24T21:00:00Z",
    workflowName: "verify",
    detailsUrl: `${runs}/${String(run)}/job/${String(run)}1`,
  });
  const redChecks = [
    verifyJob(4, "Full verify (browser 1/3)", "SUCCESS"),
    verifyJob(5, "Select verify mode", "SUCCESS"),
    verifyJob(5, "Full verify (non-browser)", "FAILURE"),
    verifyJob(5, "Full verify (browser 1/3)", "SUCCESS"),
  ];
  const jobs = (run: number) =>
    JSON.stringify({
      jobs: [
        { name: "Select verify mode", databaseId: 1, conclusion: "success" },
        {
          name: "Full verify (non-browser)",
          databaseId: run * 10 + 1,
          conclusion: "failure",
          steps: [
            { name: "Set up job", conclusion: "success" },
            {
              name: "Run pnpm verify --job non-browser",
              conclusion: "failure",
            },
            { name: "Upload", conclusion: "skipped" },
          ],
        },
      ],
    });
  const log = (...lines: string[]) =>
    ["$ node scripts/verify.ts", ...lines, "[ELIFECYCLE] Command failed."]
      .map(
        (line) =>
          `Full verify\tRun pnpm verify\t2026-12-24T21:44:49.1200991Z ${line}`,
      )
      .join("\n");
  const overBudget = (seconds: string) =>
    log(
      "$ playwright test",
      "  ✓  21 [webkit] › browser-tests/shell.spec.ts:7:1 › opens: every view (5.7s)",
      "Tests over their time budget (docs/agents/testing.md):",
      `  shell.spec.ts > opens: every view: ${seconds}s, over the browser test limit of 5.0s`,
    );
  const budgetName = "shell.spec.ts > opens: every view (over its time budget)";
  const mainRun = (
    databaseId: number,
    conclusion: string,
    verify = conclusion,
  ) => ({
    databaseId,
    conclusion,
    url: `${runs}/${String(databaseId)}`,
    verify,
  });
  const mainJobs = ({ databaseId, verify }: ReturnType<typeof mainRun>) =>
    JSON.stringify({
      jobs: [
        {
          name: "verify / Full verify",
          databaseId: databaseId * 10 + 1,
          conclusion: verify,
        },
        {
          name: "Deploy to bloom-dev",
          databaseId: databaseId * 10 + 2,
          conclusion: verify === "success" ? "failure" : "skipped",
        },
      ],
    });

  const contextOf = (checks: object[], routes: Routes = []) => {
    const { runner, calls } = fakeRunner([
      ["gh pr view 7", pr("", undefined, listed, checks)],
      ...commitRoutes(),
      ...routes,
    ]);
    const outcome = prContext("7", runner);
    expect(outcome.stderr).toBeUndefined();
    return {
      stdout: outcome.stdout ?? "",
      lines: calls.map(({ line }) => line),
    };
  };
  const redContext = (
    prLog: string | Error,
    main = [mainRun(3, "success")],
    mainLog: string | Error = new Error("main's log is not needed"),
  ) =>
    contextOf(redChecks, [
      ["gh run view 5 ", jobs(5)],
      ["--job 51 --log-failed", prLog],
      ["gh run list --workflow deploy.yml", JSON.stringify(main)],
      ...main.map((run): Routes[number] => [
        `gh run view ${String(run.databaseId)} `,
        mainJobs(run),
      ]),
      ["--job 31 --log-failed", mainLog],
    ]);
  const failuresIn = (stdout: string) =>
    stdout.split("\n").filter((line) => line.startsWith("- `"));

  test("prints the failing step, each named failure and the last log lines", () => {
    const { stdout } = redContext(overBudget("5.4"));

    expect(stdout).toContain(
      [
        `## Failed verify run\n${runs}/5`,
        [
          'Full verify (non-browser), step "Run pnpm verify --job non-browser":',
          `- \`${budgetName}\`: not failing on main (${runs}/3)`,
        ].join("\n"),
        [
          "Last log lines:",
          "    $ node scripts/verify.ts",
          "    $ playwright test",
        ].join("\n"),
      ].join("\n\n"),
    );
    expect(stdout).toContain("\n    [ELIFECYCLE] Command failed.\n\n## Files");
  });

  test.each([
    {
      name: "Vitest tests and suites, with and without colour",
      lines: [
        "$ vitest run",
        " FAIL  |tooling| scripts/a.test.ts > outer > inner",
        "\u001b[41m FAIL \u001b[49m \u001b[30m\u001b[46m app \u001b[49m\u001b[39m apps/web/src/b.test.tsx > renders",
        " FAIL  |app| tests/c.test.ts [ tests/c.test.ts ]",
      ],
      expected: [
        "scripts/a.test.ts > outer > inner",
        "apps/web/src/b.test.tsx > renders",
        "tests/c.test.ts",
      ],
    },
    {
      name: "Playwright tests once, without line numbers",
      lines: [
        "$ playwright test",
        "  ✘  2 [webkit] › browser-tests/a.spec.ts:2:32 › outer › inner (5ms)",
        "  1) [webkit] › browser-tests/a.spec.ts:2:32 › outer › inner ─────",
        "    [webkit] › browser-tests/a.spec.ts:2:32 › outer › inner ─────",
      ],
      expected: ["browser-tests/a.spec.ts > outer > inner"],
    },
    {
      name: "a failing test beside the run and each test over a limit",
      lines: [
        "$ vitest run",
        " FAIL  |tooling| scripts/a.test.ts > one",
        "Tests over their time budget (docs/agents/testing.md):",
        "  scripts/a.test.ts > two: 9.1s, over the tooling budget of 8.0s for a test that declares its cost",
        "  the browser tests took 31.0s of wall time, over the run limit of 30.0s",
      ],
      expected: [
        "scripts/a.test.ts > one",
        "scripts/a.test.ts > two (over its time budget)",
        "the browser tests (over its time budget)",
      ],
    },
    {
      name: "the check that failed when no test is named",
      lines: ["$ tsc --build", "$ eslint --max-warnings=0 .", "1 problem"],
      expected: ["eslint --max-warnings=0 ."],
    },
    {
      name: "the install, which runs before any check prints its command",
      lines: ["Error: ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION"],
      expected: ["pnpm install --frozen-lockfile"],
    },
  ])("names $name", ({ lines, expected }) => {
    const { stdout } = redContext(log(...lines));

    expect(failuresIn(stdout)).toEqual(
      expected.map((name) => `- \`${name}\`: not failing on main (${runs}/3)`),
    );
  });

  test("marks each failure by the latest main push run that was not cancelled, ignoring measured times", () => {
    const both = `${overBudget("5.4")}\n${log(" FAIL  |app| tests/a.test.ts > x")}`;
    const { stdout, lines } = redContext(
      both,
      [mainRun(6, "cancelled"), mainRun(3, "failure"), mainRun(2, "success")],
      overBudget("5.7"),
    );

    expect(failuresIn(stdout)).toEqual([
      `- \`tests/a.test.ts > x\`: not failing on main (${runs}/3)`,
      `- \`${budgetName}\`: also failing on main (${runs}/3)`,
    ]);
    const list = lines.find((line) => line.includes("run list")) ?? "";
    expect(list).toContain("--branch main --event push --status completed");
  });

  test("judges main by its verify job, not by a deploy that failed or a run that skipped verify", () => {
    const { stdout } = redContext(overBudget("5.4"), [
      mainRun(4, "success", "skipped"),
      mainRun(3, "failure", "success"),
    ]);

    expect(failuresIn(stdout)).toEqual([
      `- \`${budgetName}\`: not failing on main (${runs}/3)`,
    ]);
  });

  test.each([
    {
      name: "unknown when main stopped before the step that failed",
      prLog: overBudget("5.4"),
      expected: `- \`${budgetName}\`: unknown on main: its red run did not run the step that failed here, ${runs}/3`,
    },
    {
      name: "not failing when main got past the step that failed",
      prLog: log("Error: ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION"),
      expected: `- \`pnpm install --frozen-lockfile\`: not failing on main (${runs}/3)`,
    },
  ])("marks a failure $name", ({ prLog, expected }) => {
    const { stdout } = redContext(
      prLog,
      [mainRun(3, "failure")],
      log("$ tsc --build", "$ eslint .", "1 problem"),
    );

    expect(failuresIn(stdout)).toEqual([expected]);
  });

  test("says a check that also fails on main may fail there for another reason", () => {
    const lint = (file: string) => log("$ eslint .", file);
    const { stdout } = redContext(
      lint("a.ts"),
      [mainRun(3, "failure")],
      lint("b.ts"),
    );

    expect(failuresIn(stdout)).toEqual([
      `- \`eslint .\`: also failing on main (${runs}/3), a whole check: compare the errors in both logs`,
    ]);
  });

  test("names what failed in each of the two jobs, a failed install step included", () => {
    const job = (name: string, databaseId: number, step: string) => ({
      name,
      databaseId,
      conclusion: "failure",
      steps: [{ name: step, conclusion: "failure" }],
    });
    const stepLog = (name: string, step: string, lines: string[]) =>
      lines
        .map(
          (line, index) =>
            `${name}\t${step}\t${index ? "" : "\uFEFF"}2026-12-24T21:44:49.1200991Z ${line}`,
        )
        .join("\n");
    const nonBrowser = "Full verify (non-browser)";
    const browser = "Full verify (browser 1/3)";
    const install = "pnpm install --frozen-lockfile";
    const { stdout } = contextOf(
      [verifyJob(5, nonBrowser, "FAILURE"), verifyJob(5, browser, "FAILURE")],
      [
        [
          "gh run view 5 ",
          JSON.stringify({
            jobs: [
              job(nonBrowser, 51, "Run pnpm verify --job non-browser"),
              job(browser, 52, `Run ${install}`),
            ],
          }),
        ],
        [
          "--job 51 --log-failed",
          stepLog(nonBrowser, "Run pnpm verify --job non-browser", [
            "##[group]Run pnpm verify --job non-browser",
            "$ node scripts/verify.ts --job non-browser",
            "Error: ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION",
            "[ELIFECYCLE] Command failed with exit code 1.",
          ]),
        ],
        [
          "--job 52 --log-failed",
          stepLog(browser, `Run ${install}`, [
            `##[group]Run ${install}`,
            "Error: ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION",
            "##[error]Process completed with exit code 1.",
          ]),
        ],
        [
          "gh run list --workflow deploy.yml",
          JSON.stringify([mainRun(3, "success")]),
        ],
        ["gh run view 3 ", mainJobs(mainRun(3, "success"))],
      ],
    );

    const named = `- \`${install}\`: not failing on main (${runs}/3)`;
    expect(stdout).toContain(
      `${nonBrowser}, step "Run pnpm verify --job non-browser":\n${named}`,
    );
    expect(stdout).toContain(`${browser}, step "Run ${install}":\n${named}`);
  });

  test.each([
    {
      name: "a test failed",
      mainLines: ["  1) [webkit] › a.spec.ts:2:32 › outer › inner ─────"],
      first: `also failing on main (${runs}/3)`,
      second: `not failing on main (${runs}/3)`,
    },
    {
      name: "the run failed outside its tests",
      mainLines: ["Error: the server did not start"],
      first: `not failing on main (${runs}/3)`,
      second: `also failing on main (${runs}/3), a whole check: compare the errors in both logs`,
    },
  ])(
    "compares each browser shard with main's unsharded run where $name",
    ({ mainLines, first, second }) => {
      const command =
        "playwright install webkit && playwright test --config browser-tests";
      const shards = ["1/3", "3/3"].map((shard, index) => ({
        shard,
        name: `Full verify (browser ${shard})`,
        databaseId: 51 + index,
        step: `Run pnpm verify --job browser-${shard.slice(0, 1)}`,
      }));
      const shardLog = (shard: string, line: string) =>
        log(`$ ${command} --shard=${shard}`, line);
      const { stdout } = contextOf(
        shards.map(({ name }) => verifyJob(5, name, "FAILURE")),
        [
          [
            "gh run view 5 ",
            JSON.stringify({
              jobs: shards.map(({ name, databaseId, step }) => ({
                name,
                databaseId,
                conclusion: "failure",
                steps: [{ name: step, conclusion: "failure" }],
              })),
            }),
          ],
          [
            "--job 51 --log-failed",
            shardLog(
              "1/3",
              "  1) [webkit] › a.spec.ts:2:32 › outer › inner ──",
            ),
          ],
          [
            "--job 52 --log-failed",
            shardLog("3/3", "Error: the server did not start"),
          ],
          [
            "gh run list --workflow deploy.yml",
            JSON.stringify([mainRun(3, "failure")]),
          ],
          ["gh run view 3 ", mainJobs(mainRun(3, "failure"))],
          ["--job 31 --log-failed", log(`$ ${command}`, ...mainLines)],
        ],
      );

      expect(stdout).toContain(
        `Full verify (browser 1/3), step "Run pnpm verify --job browser-1":\n- \`a.spec.ts > outer > inner\`: ${first}\n`,
      );
      expect(stdout).toContain(
        `Full verify (browser 3/3), step "Run pnpm verify --job browser-3":\n- \`${command}\`: ${second}\n`,
      );
    },
  );

  test.each([
    { name: "cannot be read", prLog: new Error("log not found") },
    {
      name: "names no failure",
      prLog:
        "Full verify\tRun pnpm verify\t2026-12-24T21:44:49.1Z ##[error]The runner has received a shutdown signal.",
    },
  ])("says the cause is unknown when the log $name", ({ prLog }) => {
    const { stdout } = redContext(
      prLog,
      [mainRun(3, "failure")],
      overBudget("5.7"),
    );

    expect(stdout).toContain(
      'Full verify (non-browser), step "Run pnpm verify --job non-browser":\nCause unknown',
    );
    expect(stdout).not.toContain("on main (");
  });

  test.each([
    {
      name: "its log cannot be read",
      main: [mainRun(3, "failure")],
      mainLog: new Error("log not found"),
    },
    {
      name: "its log names no failure",
      main: [mainRun(3, "failure")],
      mainLog: "Full verify\tRun pnpm verify\t2026-12-24T21:44:49.1Z stopped",
    },
    { name: "every run was cancelled", main: [mainRun(6, "cancelled")] },
  ])("claims no match with main when $name", ({ main, mainLog }) => {
    const { stdout } = redContext(overBudget("5.4"), main, mainLog);

    expect(failuresIn(stdout)).toHaveLength(1);
    expect(stdout).toContain(`- \`${budgetName}\`: unknown on main`);
    expect(stdout).not.toMatch(/(?:also|not) failing on main/);
  });

  test.each([
    {
      name: "green after a red run",
      checks: [
        verifyJob(5, "Full verify", "FAILURE"),
        verifyJob(10, "Full verify", "SUCCESS"),
      ],
    },
    {
      name: "pending",
      checks: [
        verifyJob(5, "Verify mode: full", "FAILURE"),
        verifyJob(5, "Full verify", ""),
      ],
    },
    {
      name: "cancelled",
      checks: [verifyJob(5, "Full verify", "CANCELLED")],
    },
    {
      name: "green beside another workflow's failure",
      checks: [
        verifyJob(5, "Full verify", "SUCCESS"),
        {
          ...verifyJob(6, "Merge check", "FAILURE"),
          workflowName: "commit-metadata",
        },
      ],
    },
  ])(
    "is absent and requests no run or log when verify is $name",
    ({ checks }) => {
      const { stdout, lines } = contextOf(checks);

      expect(stdout).not.toContain("## Failed verify run");
      expect(lines.filter((line) => line.startsWith("gh run"))).toEqual([]);
    },
  );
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
  {
    command: "pr:context <pr> --show",
    read: (selector: string, runner: Runner) =>
      prShow(selector, ["notes.md"], runner),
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

  test.each([
    { target: "notes.md", stdout: "1\t- a\n2\t  - b\n3\t  - c" },
    { target: "notes.md:2-3", stdout: "2\t  - b\n3\t  - c" },
    { target: "notes.md:3-90", stdout: "3\t  - c" },
  ])(
    "--show $target prints those lines at the PR's head, not the checkout's (spawns git)",
    ({ target, stdout }) => {
      expect(prShow("7", [target], runnerIn(join(folder, "clone")))).toEqual({
        status: 0,
        stdout,
      });
    },
  );

  test.each([
    { target: "gone.md", cause: "path 'gone.md' does not exist in" },
    { target: "notes.md:4-9", cause: "notes.md has 3 lines at" },
  ])("--show $target fails by name (spawns git)", ({ target, cause }) => {
    const outcome = prShow("7", [target], runnerIn(join(folder, "clone")));

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain(cause);
    expect(outcome.stderr).toContain(commits.headRefOid);
  });

  test("--show names each target it cannot read, then prints the others (spawns git)", () => {
    const { status, stdout } = prShow(
      "7",
      ["gone.md", "notes.md:2-3", "main.ts:5-6", "style.css:1-1"],
      runnerIn(join(folder, "clone")),
    );

    expect(status).toBe(0);
    expect(stdout).toMatch(
      /^Not shown: gone\.md: .*path 'gone\.md' does not exist in/,
    );
    expect(stdout).toContain(
      "\nNot shown: main.ts:5-6: main.ts has 1 lines at",
    );
    expect(stdout).toMatch(
      /\n\n==> notes\.md:2-3 <==\n2\t {2}- b\n3\t {2}- c\n\n==> style\.css:1-1 <==\n1\t\.a\.b \{$/,
    );
  });

  test("--show fails and names every cause when it can read no target (spawns git)", () => {
    const { status, stderr } = prShow(
      "7",
      ["gone.md", "notes.md:4-9"],
      runnerIn(join(folder, "clone")),
    );

    expect(status).toBe(1);
    expect(stderr).toContain("path 'gone.md' does not exist in");
    expect(stderr).toContain("notes.md has 3 lines at");
  });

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
