import { expect, onTestFinished, test, vi } from "vitest";
import BrowserBudgetReporter, {
  judgeBrowserTimings,
  judgeTimings,
  type TimedModule,
} from "./lib/test-budget.ts";

const budgets = { app: { test: 100, costlyTest: 500, tier: 1_000 } };

const timed = (
  tests: TimedModule["tests"],
  module: Partial<TimedModule> = {},
): TimedModule => ({
  tier: "app",
  file: "a.test.ts",
  duration: 0,
  tests,
  ...module,
});

test("passes tests at their budget, the larger one for a name that declares its cost", () => {
  expect(
    judgeTimings(
      [
        timed([
          { name: "quick", duration: 100 },
          { name: "builds (runs wrangler twice)", duration: 500 },
          { name: "commits (spawns git)", duration: 500 },
        ]),
      ],
      budgets,
    ),
  ).toEqual({ failures: [], warnings: [] });
});

test("fails each test over its budget, naming the file, the time and the limit", () => {
  expect(
    judgeTimings(
      [
        timed([
          { name: "undeclared", duration: 1_200 },
          { name: "commits (spawns git)", duration: 2_000 },
        ]),
      ],
      budgets,
    ).failures,
  ).toEqual([
    "a.test.ts > undeclared: 1.2s, over the app budget of 0.1s",
    "a.test.ts > commits (spawns git): 2.0s, over the app budget of 0.5s for a test that declares its cost",
  ]);
});

test("warns, without failing, when a tier's files together pass its budget", () => {
  expect(
    judgeTimings(
      [timed([], { duration: 600 }), timed([], { duration: 600 })],
      budgets,
    ),
  ).toEqual({
    failures: [],
    warnings: ["the app tier took 1.2s of test time, over its 1.0s budget"],
  });
});

test("fails a project that has no budget", () => {
  expect(judgeTimings([timed([], { tier: "new" })], budgets).failures).toEqual([
    "a.test.ts: the new project has no test budget",
  ]);
});

test("only warns about a slow test on an overloaded machine, and still fails a missing budget", () => {
  const { failures, warnings } = judgeTimings(
    [
      timed([{ name: "undeclared", duration: 1_200 }]),
      timed([], { tier: "new" }),
    ],
    budgets,
    { overloaded: true },
  );

  expect(failures).toEqual(["a.test.ts: the new project has no test budget"]);
  expect(warnings).toEqual([
    "a.test.ts > undeclared: 1.2s, over the app budget of 0.1s",
  ]);
});

const limits = { test: 100, run: 300 };

const timedInBrowser = (name: string, start: number, duration: number) => ({
  name,
  start,
  duration,
});

test("passes browser tests at their limit whose parallel run ends at the run limit", () => {
  expect(
    judgeBrowserTimings(
      [
        timedInBrowser("a", 1_000, 100),
        timedInBrowser("b", 1_000, 100),
        timedInBrowser("c", 1_050, 100),
        timedInBrowser("d", 1_200, 100),
      ],
      limits,
    ),
  ).toEqual({ failures: [], warnings: [] });
});

test("fails a slow browser test and a slow run, naming the time and the limit", () => {
  const slow = [
    timedInBrowser("a", 1_000, 200),
    timedInBrowser("b", 1_500, 100),
  ];
  const found = [
    "a: 0.2s, over the browser test limit of 0.1s",
    "the browser tests took 0.6s of wall time, over the run limit of 0.3s",
  ];

  expect(judgeBrowserTimings(slow, limits)).toEqual({
    failures: found,
    warnings: [],
  });
  expect(judgeBrowserTimings(slow, limits, { overloaded: true })).toEqual({
    failures: [],
    warnings: found,
  });
});

test.each([
  { name: "a test over 5 s", results: [[0, 5_001]], status: "failed" },
  {
    name: "tests over 30 s of wall time",
    results: Array.from({ length: 7 }, (_, index) => [index * 4_400, 4_400]),
    status: "failed",
  },
  {
    name: "a run within both limits",
    results: [[0, 5_000]],
    status: undefined,
  },
])("in CI, reports $name as $status", ({ results, status }) => {
  vi.stubEnv("CI", "true");
  const error = vi.spyOn(console, "error").mockReturnValue();
  onTestFinished(() => {
    vi.unstubAllEnvs();
    error.mockRestore();
  });
  const reporter = new BrowserBudgetReporter();
  for (const [start = 0, duration = 0] of results)
    reporter.onTestEnd(
      { titlePath: () => ["", "webkit", "a.spec.ts", "journey"] },
      { startTime: new Date(start), duration },
    );

  expect(reporter.onEnd()?.status).toBe(status);
  expect(error).toHaveBeenCalledTimes(status === undefined ? 0 : 1);
});
