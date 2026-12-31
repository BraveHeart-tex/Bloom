import { defineConfig, devices } from "@playwright/test";
import { specPattern } from "../../../scripts/lib/browser-shards.ts";

const workerPort = process.env.WORKER_PORT;

export default defineConfig({
  testDir: ".",
  testMatch: specPattern,
  globalSetup: "./warm-up.ts",
  outputDir: "../node_modules/.tmp/browser-tests/results",
  forbidOnly: true,
  timeout: 15_000,
  globalTimeout: 120_000,
  retries: 0,
  fullyParallel: true,
  reporter: [["list"], ["../../../scripts/lib/test-budget.ts"]],
  use: {
    ...devices["iPhone 17"],
    viewport: { width: 402, height: 874 },
    serviceWorkers: "block",
    ...(workerPort && { baseURL: `http://localhost:${workerPort}` }),
  },
  projects: [{ name: "webkit" }],
  webServer: {
    command:
      "vite build .. && vite build .. --assetsDir next --outDir node_modules/.tmp/browser-tests/next-build && vite build && vite build lab && pnpm --filter @bloom/api exec wrangler dev --port 0 --inspector-port 0",
    env: {
      NO_COLOR: "1",
      NODE_NO_WARNINGS: "1",
      WRANGLER_HIDE_BANNER: "true",
    },
    wait: { stdout: /Ready on http:\/\/localhost:(?<worker_port>\d+)/ },
  },
});
