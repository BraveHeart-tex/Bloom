import type { StepSeeds } from "../lib/seeds.ts";

export const format: StepSeeds = {
  step: "pnpm format:check",
  seeds: [
    {
      name: "Format",
      change: "`{ status: 404 }` → `{status:404}` in the Worker",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "{ status: 404 }",
          replace: "{status:404}",
        },
      ],
      fails: /^\[warn\] apps\/api\/src\/index\.ts$/,
    },
  ],
};
