import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  ).toEqual([]);
});

test("names a slow browser test and a slow run with the time and the limit", () => {
  expect(
    judgeBrowserTimings(
      [timedInBrowser("a", 1_000, 200), timedInBrowser("b", 1_500, 100)],
      limits,
    ),
  ).toEqual([
    "a: 0.2s, over the browser test limit of 0.1s",
    "the browser tests took 0.6s of wall time, over the run limit of 0.3s",
  ]);
});

function endBrowserRun(
  results: readonly (readonly [start: number, duration: number])[],
  env: Record<string, string>,
  title = "journey",
) {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const warn = vi.spyOn(console, "warn").mockReturnValue();
  onTestFinished(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
  });
  const reporter: Pick<BrowserBudgetReporter, "onTestEnd"> & {
    onEnd(): unknown;
  } = new BrowserBudgetReporter();
  for (const [start, duration] of results)
    reporter.onTestEnd(
      { titlePath: () => ["", "webkit", "a.spec.ts", title] },
      { startTime: new Date(start), duration },
    );
  const exitCode = process.exitCode;
  expect(reporter.onEnd()).toBeUndefined();
  expect(process.exitCode).toBe(exitCode);
  return warn.mock.calls.map(([text]) => String(text));
}

const slowTest =
  "a.spec.ts > journey: 5.1s, over the browser test limit of 5.0s";

test.each([
  {
    name: "a test over 5 s in CI as an annotation",
    ci: "true",
    results: [[0, 5_100]] as const,
    warnings: [`::warning::Test budget: ${slowTest}`],
  },
  {
    name: "a test over 5 s outside CI as plain text",
    ci: "",
    results: [[0, 5_100]] as const,
    warnings: [`Test budget warning: ${slowTest}`],
  },
  {
    name: "tests over 30 s of wall time",
    ci: "true",
    results: Array.from(
      { length: 7 },
      (_, index) => [index * 4_400, 4_400] as const,
    ),
    warnings: [
      "::warning::Test budget: the browser tests took 30.8s of wall time, over the run limit of 30.0s",
    ],
  },
  {
    name: "nothing for a run within both limits",
    ci: "true",
    results: [[0, 5_000]] as const,
    warnings: [],
  },
])("warns of $name, never failing the run", ({ ci, results, warnings }) => {
  expect(endBrowserRun(results, { CI: ci })).toEqual(warnings);
});

test("escapes a test title that an annotation would decode", () => {
  expect(endBrowserRun([[0, 5_100]], { CI: "true" }, "50%0A")).toEqual([
    "::warning::Test budget: a.spec.ts > 50%250A: 5.1s, over the browser test limit of 5.0s",
  ]);
});

test("writes the browser timings to the file the median check names", () => {
  const folder = mkdtempSync(join(tmpdir(), "bloom-browser-timings-"));
  onTestFinished(() => {
    rmSync(folder, { recursive: true });
  });
  const file = join(folder, "timings.json");

  endBrowserRun([[7, 1_200]], { BROWSER_TIMINGS_FILE: file });

  expect(JSON.parse(readFileSync(file, "utf8"))).toEqual([
    { name: "a.spec.ts > journey", start: 7, duration: 1_200 },
  ]);
});
