import type { StepSeeds } from "../lib/seeds.ts";

export const test: StepSeeds = {
  step: "pnpm test",
  seeds: [
    {
      name: "Failing test",
      change: "expected `<title>Not Bloom</title>`",
      edits: [
        {
          file: "tests/worker-serves-web.test.ts",
          find: '.toContain("<title>Bloom</title>")',
          replace: '.toContain("<title>Not Bloom</title>")',
        },
      ],
      fails:
        /AssertionError: expected .* to contain '<title>Not Bloom<\/title>'/,
    },
  ],
};
