import type { StepSeeds } from "../lib/seeds.ts";

export const install: StepSeeds = {
  step: "pnpm install --frozen-lockfile",
  seeds: [
    {
      name: "Lockfile drift",
      change:
        "an `overrides` entry pins `vite` to 8.4.3 without a new lockfile",
      edits: [
        {
          file: "pnpm-workspace.yaml",
          append: "overrides:\n  vite: 8.4.3\n",
        },
      ],
      fails: /Cannot proceed with the frozen installation/,
    },
  ],
};
