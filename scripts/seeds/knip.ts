import type { StepSeeds } from "../lib/seeds.ts";

const seeded = "export function seeded() {\n  return 1;\n}\n";
const seededTest = (from: string) =>
  [
    'import { expect, test } from "vitest";',
    `import { seeded } from "${from}";`,
    "",
    'test("seeded helper", () => {',
    "  expect(seeded()).toBe(1);",
    "});",
    "",
  ].join("\n");

export const knip: StepSeeds = {
  step: "pnpm knip",
  seeds: [
    {
      name: "Test-only domain helper",
      change: "domain helper exported only for its test",
      edits: [
        { file: "packages/domain/src/seeded.ts", create: seeded },
        {
          file: "packages/domain/src/seeded.test.ts",
          create: seededTest("./seeded.js"),
        },
      ],
      fails: /^packages\/domain\/src\/seeded\.ts$/,
    },
    {
      name: "Unused package API",
      change:
        "unused `export function seeded()` in a new script, an entry file that only `--include-entry-exports` checks",
      edits: [{ file: "scripts/seeded.ts", create: seeded }],
      fails: /^seeded\s+function\s+scripts\/seeded\.ts/,
    },
  ],
};
