import { configDefaults, defineConfig } from "vitest/config";
import { testBudget } from "./scripts/lib/test-budget.ts";

const budget = testBudget({
  tooling: { test: 3_000, costlyTest: 8_000, tier: 60_000 },
  app: { test: 3_000, costlyTest: 5_000, tier: 20_000 },
  worker: { test: 3_000, costlyTest: 5_000, tier: 10_000 },
});

const excludedFromPullRequests =
  process.env.GITHUB_EVENT_NAME === "pull_request"
    ? ["scripts/artifact-hash.test.ts"]
    : [];

export default defineConfig({
  test: {
    ...(process.env.CI ? {} : { maxWorkers: 4 }),
    globalSetup: ["tests/start-workerd.ts"],
    projects: [
      {
        plugins: [budget],
        test: {
          name: "tooling",
          include: ["scripts/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...excludedFromPullRequests],
          testTimeout: 15_000,
          hookTimeout: 15_000,
        },
      },
      {
        plugins: [budget],
        test: {
          name: "app",
          include: [
            "tests/**/*.test.ts",
            "apps/web/src/**/*.test.{ts,tsx}",
            "packages/*/src/**/*.test.ts",
          ],
          setupFiles: ["apps/web/src/test-support/component-environment.ts"],
          css: { include: [/\?raw$/] },
          testTimeout: 15_000,
        },
      },
      "apps/api/vitest.config.ts",
    ],
  },
});
