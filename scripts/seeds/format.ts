import type { StepSeeds } from "../lib/seeds.ts";

export const format: StepSeeds = {
  step: "pnpm format:check",
  seeds: [
    {
      name: "Format",
      change: "`fetch(input, init)` → `fetch(input,init)` in the Worker",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "=> fetch(input, init)",
          replace: "=> fetch(input,init)",
        },
      ],
      fails: /^\[warn\] apps\/api\/src\/index\.ts$/,
    },
  ],
};
