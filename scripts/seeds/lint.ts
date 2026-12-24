import type { StepSeeds } from "../lib/seeds.ts";

export const lint: StepSeeds = {
  step: "pnpm lint",
  seeds: [
    {
      name: "Lint",
      change: "the Worker `scheduled()` handler stops awaiting its sweep",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "    await identityStore(env)",
          replace: "    void identityStore(env)",
        },
      ],
      fails: /@typescript-eslint\/require-await/,
    },
    {
      name: "Comment",
      change: "Narration comment above the Worker `fetch()`",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "  async fetch(request, env) {\n",
          replace:
            "  // Answers API requests with 404.\n  async fetch(request, env) {\n",
        },
      ],
      fails: /error {2}Code carries no comments:/,
    },
  ],
};
