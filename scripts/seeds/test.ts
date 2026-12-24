import type { StepSeeds } from "../lib/seeds.ts";

export const test: StepSeeds = {
  step: "pnpm test",
  seeds: [
    {
      name: "Failing test",
      change: "a new domain test that expects 1 to be 2",
      edits: [
        {
          file: "packages/domain/src/seeded.test.ts",
          create:
            'import { expect, test } from "vitest";\n\ntest("seeded failure", () => {\n  expect(1).toBe(2);\n});\n',
        },
      ],
      fails: /^AssertionError: expected 1 to be 2/,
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
  ],
};
