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
    {
      name: "Slow test",
      change: "a domain test that blocks for 4 seconds",
      edits: [
        {
          file: "packages/domain/src/slow-seed.test.ts",
          create:
            'import { expect, test } from "vitest";\n\ntest("is slow", () => {\n  const flag = new Int32Array(new SharedArrayBuffer(4));\n  expect(Atomics.wait(flag, 0, 0, 4000)).toBe("timed-out");\n});\n',
        },
      ],
      fails:
        /^packages\/domain\/src\/slow-seed\.test\.ts > is slow: 4\.\ds, over the app budget of 3\.0s$/,
    },
    {
      name: "Dependency without a purpose",
      change: "`fast-check` row removed from docs/dependencies.md",
      edits: [
        {
          file: "docs/dependencies.md",
          find: "| `fast-check`                       | `@bloom/domain`, `@bloom/web`      | Property-based domain and local command tests                                                               |\n",
          replace: "",
        },
      ],
      fails:
        /\+ {3}"fast-check in @bloom\/domain \(packages\/domain\/package\.json\)",/,
    },
  ],
};
