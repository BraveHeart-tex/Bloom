import type { StepSeeds } from "../lib/seeds.ts";

export const lint: StepSeeds = {
  step: "pnpm lint",
  seeds: [
    {
      name: "Lint",
      change: "an `async` Worker `scheduled()` handler with no await",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "export default {\n",
          replace:
            "export default {\n  async scheduled(controller) {\n    controller.noRetry();\n  },\n",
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
