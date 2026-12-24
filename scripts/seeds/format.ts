import type { StepSeeds } from "../lib/seeds.ts";

export const format: StepSeeds = {
  step: "pnpm format:check",
  seeds: [
    {
      name: "Format",
      change: "a new domain file with `{status:404}`",
      edits: [
        {
          file: "packages/domain/src/seeded.ts",
          create: "export const seeded = {status:404};\n",
        },
      ],
      fails: /^\[warn\] packages\/domain\/src\/seeded\.ts$/,
    },
  ],
};
