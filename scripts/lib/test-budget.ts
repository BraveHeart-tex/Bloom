import { availableParallelism, loadavg } from "node:os";
import type { Plugin } from "vitest/config";
import type { Reporter, TestModule } from "vitest/node";

export interface Budget {
  test: number;
  costlyTest: number;
  tier: number;
}

export interface TimedModule {
  tier: string;
  file: string;
  duration: number;
  tests: readonly { name: string; duration: number }[];
}

const declaresCost = /\((?:spawns|runs) [^)]+\)/;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export function judgeTimings(
  modules: readonly TimedModule[],
  budgets: Readonly<Record<string, Budget>>,
  { overloaded = false }: { overloaded?: boolean } = {},
) {
  const failures: string[] = [];
  const slow: string[] = [];
  const totals = new Map<string, number>();
  for (const { tier, file, duration, tests } of modules) {
    const budget = budgets[tier];
    if (budget === undefined) {
      failures.push(`${file}: the ${tier} project has no test budget`);
      continue;
    }
    totals.set(tier, (totals.get(tier) ?? 0) + duration);
    for (const test of tests) {
      const costly = declaresCost.test(test.name);
      const limit = costly ? budget.costlyTest : budget.test;
      if (test.duration > limit)
        slow.push(
          `${file} > ${test.name}: ${seconds(test.duration)}, over the ${tier} budget of ${seconds(limit)}${costly ? " for a test that declares its cost" : ""}`,
        );
    }
  }
  const warnings = [...totals].flatMap(([tier, total]) => {
    const limit = budgets[tier]?.tier ?? 0;
    return total > limit
      ? [
          `the ${tier} tier took ${seconds(total)} of test time, over its ${seconds(limit)} budget`,
        ]
      : [];
  });
  return overloaded
    ? { failures, warnings: [...warnings, ...slow] }
    : { failures: [...failures, ...slow], warnings };
}

const machineOverloaded = () =>
  !process.env.CI && (loadavg()[0] ?? 0) > availableParallelism();

const timed = (module: TestModule): TimedModule => ({
  tier: module.project.name,
  file: module.relativeModuleId,
  duration: module.diagnostic().duration,
  tests: [...module.children.allTests()].map((test) => ({
    name: test.fullName,
    duration: test.diagnostic()?.duration ?? 0,
  })),
});

const reporter = (budgets: Readonly<Record<string, Budget>>): Reporter => ({
  onTestRunEnd(modules) {
    const { failures, warnings } = judgeTimings(modules.map(timed), budgets, {
      overloaded: machineOverloaded(),
    });
    for (const warning of warnings)
      console.warn(`Test budget warning: ${warning}`);
    if (!failures.length) return;
    console.error(
      [
        "Tests over their time budget (docs/agents/testing.md):",
        ...failures.map((failure) => `  ${failure}`),
      ].join("\n"),
    );
    process.exitCode = 1;
  },
});

export function testBudget(budgets: Readonly<Record<string, Budget>>): Plugin {
  const budgetReporter = reporter(budgets);
  return {
    name: "bloom-test-budget",
    configureVitest({ vitest }) {
      const reporters = vitest.config.reporters as unknown[];
      if (!reporters.includes(budgetReporter)) reporters.push(budgetReporter);
    },
  };
}
