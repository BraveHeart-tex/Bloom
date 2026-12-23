import { defineConfig, devices } from "@playwright/test";

const harnessPort = process.env.HARNESS_PORT;

export default defineConfig({
  testDir: ".",
  outputDir: "../node_modules/.tmp/browser-tests/results",
  forbidOnly: true,
  timeout: 15_000,
  globalTimeout: 120_000,
  retries: 0,
  fullyParallel: true,
  reporter: "list",
  use: harnessPort ? { baseURL: `http://localhost:${harnessPort}` } : {},
  projects: [{ name: "webkit", use: devices["Desktop Safari"] }],
  webServer: {
    command: "vite build && vite preview",
    env: { NO_COLOR: "1", NODE_NO_WARNINGS: "1" },
    wait: { stdout: /Local:\s+http:\/\/localhost:(?<harness_port>\d+)/ },
  },
});
