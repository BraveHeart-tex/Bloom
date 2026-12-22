import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "tooling",
          include: ["scripts/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "app",
          include: [
            "tests/**/*.test.ts",
            "apps/web/src/**/*.test.{ts,tsx}",
            "packages/*/src/**/*.test.ts",
          ],
        },
      },
      "apps/api/vitest.config.ts",
    ],
  },
});
