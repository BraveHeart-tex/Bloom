import type { StepSeeds } from "../lib/seeds.ts";

export const browserTests: StepSeeds = {
  step: "pnpm test:browser",
  seeds: [
    {
      name: "Failing WebKit test",
      change: "a new spec that expects WebKit to be `chromium`",
      edits: [
        {
          file: "apps/web/browser-tests/seeded.spec.ts",
          create:
            'import { expect, test } from "@playwright/test";\n\ntest("runs in chromium", ({ browserName }) => {\n  expect(browserName).toBe("chromium");\n});\n',
        },
      ],
      fails: /^Expected: "chromium"$/,
    },
  ],
};
