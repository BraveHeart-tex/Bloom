import type { StepSeeds } from "../lib/seeds.ts";

export const lint: StepSeeds = {
  step: "pnpm lint",
  seeds: [
    {
      name: "Lint",
      change: "an `async` function with no await in a new domain file",
      edits: [
        {
          file: "packages/domain/src/seeded.ts",
          create: "export async function seeded() {\n  return 1;\n}\n",
        },
      ],
      fails: /@typescript-eslint\/require-await/,
    },
  ],
};
