import type { StepSeeds } from "../lib/seeds.ts";

export const browserTests: StepSeeds = {
  step: "pnpm test:browser",
  seeds: [
    {
      name: "Failing WebKit test",
      change: "expected the aborted command to report `unavailable`",
      edits: [
        {
          file: "apps/web/browser-tests/local-commands.spec.ts",
          find: 'code: "interrupted"',
          replace: 'code: "unavailable"',
        },
      ],
      fails: /^- {3}"code": "unavailable",$/,
    },
  ],
};
