import type { StepSeeds } from "../lib/seeds.ts";

export const lint: StepSeeds = {
  step: "pnpm lint",
  seeds: [
    {
      name: "Lint",
      change: "Worker `fetch()` → `async fetch()` with no await",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "  fetch() {",
          replace: "  async fetch() {",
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
          find: "  fetch() {",
          replace: "  // Answers every request with 404.\n  fetch() {",
        },
      ],
      fails: /bloom\/no-comments/,
    },
  ],
};
