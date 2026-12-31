import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { ciFailure } from "./ci-failure.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const head = "a".repeat(40);
const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";
const jobUrl = "https://github.com/BraveHeart-tex/Bloom/actions/runs/1/job/42";
const fullLog =
  "scripts/gh.sh run view --job 42 --log --repo BraveHeart-tex/Bloom";

const realLog = (name: string) =>
  readFileSync(
    new URL(`fixtures/job-logs/${name}.txt`, import.meta.url),
    "utf8",
  );
const log = (...lines: string[]) =>
  [
    "##[group]Run pnpm verify --job non-browser",
    "$ node scripts/verify.ts --job non-browser",
    ...lines,
    "[ELIFECYCLE] Command failed with exit code 1.",
    "##[error]Process completed with exit code 1.",
    "Post job cleanup.",
    "[command]/usr/bin/git version",
  ]
    .map((line) => `verify\tRun\t2026-01-01T00:00:00.0000000Z ${line}`)
    .join("\n");

function run(jobLog: string | Error, conclusion: string | null = "FAILURE") {
  const { runner } = fakeRunner([
    ["gh pr view 7 --json url --jq .url", `${url}\n`],
    ["--job 42 --log-failed --repo BraveHeart-tex/Bloom", jobLog],
    [
      "pullRequest(number:$number)",
      JSON.stringify({
        data: {
          repository: {
            pullRequest: {
              commits: {
                nodes: [
                  {
                    commit: {
                      oid: head,
                      status: null,
                      checkSuites: {
                        nodes: [
                          {
                            status: conclusion ? "COMPLETED" : "IN_PROGRESS",
                            workflowRun: { databaseId: 1 },
                            checkRuns: {
                              nodes: [
                                {
                                  name: "Full verify",
                                  status: conclusion
                                    ? "COMPLETED"
                                    : "IN_PROGRESS",
                                  conclusion,
                                  startedAt: null,
                                  databaseId: 42,
                                  detailsUrl: jobUrl,
                                  isRequired: true,
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      }),
    ],
  ]);
  return ciFailure("7", runner).stdout ?? "";
}

test("reports a failed browser test of a real run with each of its errors", () => {
  expect(run(realLog("browser-test"))).toBe(
    [
      `Failed checks on ${head}:`,
      "",
      `Full verify: ${jobUrl}`,
      "Failed step: Run pnpm verify --job browser-1",
      "",
      "browser-tests/calendar.journey.spec.ts > a time marked as incomplete and then unmarked stays so after each reload",
      "  At: apps/web/browser-tests/calendar.journey.spec.ts:896",
      "  Error: expect(locator).toBeHidden() failed",
      "  Locator:  getByRole('dialog', { name: 'Don’t remember the dates?' })",
      "  Expected: hidden",
      "  Received: visible",
      "  Timeout:  5000ms",
      "  Error: automatic journey checks",
      "  expect(received).toEqual(expected) // deep equality",
      "  - Expected  - 1",
      "  + Received  + 3",
      "  - Array []",
      "  + Array [",
      `  +   "uncaught error: Unhandled Promise Rejection: TypeError: undefined is not an object (evaluating 'e.current')",`,
      "  + ]",
      "  Rerun: pnpm test:browser browser-tests/calendar.journey.spec.ts:864",
    ].join("\n"),
  );
});

test("reports a Vitest hook timeout of a real run", () => {
  const report = run(realLog("vitest-hook-timeout"));

  expect(report).toContain(
    [
      "Failed step: Run pnpm verify --job non-browser",
      "",
      "tests/worker-serves-web.test.ts",
      "  At: tests/worker-serves-web.test.ts:20",
      "  Error: Hook timed out in 10000ms.",
      '  If this is a long-running hook, pass a timeout value as the last argument or configure it globally with "hookTimeout".',
      "  Rerun: pnpm test --project app tests/worker-serves-web.test.ts",
    ].join("\n"),
  );
});

test("reports a failed Vitest assertion, and reruns only that test", () => {
  const report = run(
    log(
      "$ node scripts/test-queue.ts vitest run",
      " FAIL  |worker| src/a.test.ts > outer (a) > it's one",
      " FAIL  |worker| src/a.test.ts > outer (a) > two",
      "AssertionError: expected 1 to be 2 // Object.is equality",
      "",
      "- 2",
      "+ 1",
      "",
      " ❯ helper node_modules/x/index.js:9:9",
      " ❯ src/a.test.ts:2:70",
      "      2|   expect(1).toBe(2);",
      "       |             ^",
      "⎯⎯⎯⎯[1/2]⎯",
      " Test Files  1 failed (1)",
    ),
  );

  const body = [
    "  At: apps/api/src/a.test.ts:2",
    "  AssertionError: expected 1 to be 2 // Object.is equality",
    "  - 2",
    "  + 1",
  ];
  expect(report).toContain(
    [
      "src/a.test.ts > outer (a) > it's one",
      ...body,
      String.raw`  Rerun: pnpm test --project worker src/a.test.ts -t 'outer \(a\).+it'\''s one'`,
      "",
      "src/a.test.ts > outer (a) > two",
      ...body,
      String.raw`  Rerun: pnpm test --project worker src/a.test.ts -t 'outer \(a\).+two'`,
    ].join("\n"),
  );
});

test.each([
  {
    name: "knip",
    lines: [
      "$ knip --include-entry-exports && knip --production",
      "Unused exports (1)",
      "logExcerpt  scripts/lib/job-log.ts:35:14",
    ],
    expected: [
      "knip --include-entry-exports && knip --production",
      "  Unused exports (1)",
      "  logExcerpt  scripts/lib/job-log.ts:35:14",
      "  Rerun: pnpm knip",
    ],
  },
  {
    name: "tsc, whose errors CI prints more than once",
    lines: [
      "$ tsc --build",
      "##[error]a.ts(27,32): error TS2345: wrong",
      "##[error]a.ts(27,32): error TS2345: wrong",
    ],
    expected: [
      "tsc --build",
      "  a.ts(27,32): error TS2345: wrong",
      "  Rerun: pnpm typecheck",
    ],
  },
  {
    name: "a nested build, past its ordinary output",
    lines: [
      "$ pnpm --filter @bloom/web build && pnpm --filter @bloom/api build",
      "$ vite build",
      "transforming...",
      "3 modules transformed.",
      "error during build:",
      "Could not resolve ./x",
    ],
    expected: [
      "vite build",
      "  3 modules transformed.",
      "  error during build:",
      "  Could not resolve ./x",
      "  Rerun: pnpm build",
    ],
  },
  {
    name: "eslint, with the file of an error that follows a warning",
    lines: [
      "$ eslint --max-warnings=0 .",
      "/repo/a.ts",
      "##[warning]  3:1  warning  Unused directive",
      "##[error]  5:1  error  Bad  no-bad",
    ],
    expected: [
      "eslint --max-warnings=0 .",
      "  /repo/a.ts",
      "    3:1  warning  Unused directive",
      "    5:1  error  Bad  no-bad",
      "  Rerun: pnpm lint",
    ],
  },
  {
    name: "prettier, with the files listed before one named after an error",
    lines: [
      "$ prettier --check .",
      "Checking formatting...",
      "[warn] a.ts",
      "[warn] error.ts",
    ],
    expected: [
      "prettier --check .",
      "  Checking formatting...",
      "  [warn] a.ts",
      "  [warn] error.ts",
      "  Rerun: pnpm format:check",
    ],
  },
  {
    name: "eslint, with the same error in two files",
    lines: [
      "$ eslint --max-warnings=0 .",
      "/repo/a.ts",
      "##[error]  1:1  error  Bad  no-bad",
      "/repo/b.ts",
      "##[error]  1:1  error  Bad  no-bad",
    ],
    expected: [
      "eslint --max-warnings=0 .",
      "  /repo/a.ts",
      "    1:1  error  Bad  no-bad",
      "  /repo/b.ts",
      "    1:1  error  Bad  no-bad",
      "  Rerun: pnpm lint",
    ],
  },
  {
    name: "a test over its time budget",
    lines: [
      "$ playwright test",
      "Tests over their time budget (docs/agents/testing.md):",
      "  shell.spec.ts > opens: every view: 6.5s, over the browser test limit of 5.0s",
    ],
    expected: [
      "shell.spec.ts > opens: every view (over its time budget)",
      "  shell.spec.ts > opens: every view: 6.5s, over the browser test limit of 5.0s",
      "  Rerun: pnpm test:browser shell.spec.ts",
    ],
  },
])("reports $name", ({ lines, expected }) => {
  expect(run(log(...lines))).toBe(
    [
      `Failed checks on ${head}:`,
      "",
      `Full verify: ${jobUrl}`,
      "Failed step: Run pnpm verify --job non-browser",
      "",
      ...expected,
    ].join("\n"),
  );
});

test("blames the step that failed, not an install that passed earlier in the job's log", () => {
  const report = run(
    `verify\tUNKNOWN STEP\t2026-01-01T00:00:00Z ##[group]Run pnpm install --frozen-lockfile\n${log(
      "$ node scripts/test-queue.ts pnpm --filter @bloom/web test:browser --shard=1/3",
      "$ playwright test --shard=1/3",
      "Error: the server did not start",
    )}`,
  );

  expect(report).toContain(
    [
      "Failed step: Run pnpm verify --job non-browser",
      "",
      "playwright test",
      "  Error: the server did not start",
      "  Rerun: pnpm test:browser",
    ].join("\n"),
  );
});

test("limits the failures and the lines of each, and counts what it left out", () => {
  const failures = Array.from({ length: 8 }, (_, index) => [
    ` FAIL  |tooling| scripts/a.test.ts > ${String(index)}`,
    `Error: ${"x".repeat(1000)}`,
    ...Array.from({ length: 40 }, (_line, line) => `+ ${String(line)}`),
    " ❯ scripts/a.test.ts:2:70",
  ]);
  const report = run(log("$ vitest run", ...failures.flat()));

  expect(report.match(/Rerun:/g)).toHaveLength(5);
  expect(report).toContain(
    `  + 13\n  (26 more lines left out)\n  Rerun: pnpm test`,
  );
  expect(report).toContain(`3 more failures left out. Full log: ${fullLog}`);
  expect(report).not.toContain("cleanup");
  expect(report.length).toBeLessThan(5000);
});

test.each([
  {
    name: "names no failure",
    jobLog: "zizmor\tLint\t2026-01-01T00:00:00Z 12 findings",
    expected: "No failure is named in its log.",
  },
  {
    name: "cannot be read",
    jobLog: new Error("log not found"),
    expected: "Its log cannot be read.",
  },
])(
  "gives the full log's command when the log $name",
  ({ jobLog, expected }) => {
    expect(run(jobLog)).toContain(`${expected} Full log: ${fullLog}`);
  },
);

test.each([
  { conclusion: "SUCCESS", expected: `No check failed on ${head}.` },
  {
    conclusion: null,
    expected: `No check failed on ${head}. Still running: Full verify.`,
  },
])("says nothing failed when a check is $conclusion", (row) => {
  expect(run("", row.conclusion)).toBe(row.expected);
});
