import { expect, test } from "vitest";
import { judgeTimings, type TimedModule } from "./lib/test-budget.ts";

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
