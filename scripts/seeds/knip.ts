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
      name: "Unused export",
      change: "unused `export function seeded()` in `app.tsx`",
      edits: [
        {
          file: "apps/web/src/app.tsx",
          find: "    </main>\n  );\n}\n",
          replace: `    </main>\n  );\n}\n\n${seeded}`,
        },
      ],
      fails: /^seeded\s+function\s+apps\/web\/src\/app\.tsx/,
    },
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
      name: "Tested package API (control)",
      change: "package API covered only by a test, which passes",
      edits: [
        {
          file: "packages/domain/src/index.ts",
          find: 'export type { Invalid } from "./validation";\n',
          replace: `export type { Invalid } from "./validation";\n\n${seeded}`,
        },
        {
          file: "packages/domain/src/index.test.ts",
          create: seededTest("./index.js"),
        },
      ],
    },
    {
      name: "Unused package API",
      change: "unused `export function seeded()` in the contracts package",
      edits: [
        {
          file: "packages/contracts/src/index.ts",
          find: 'export { googleIdentityClaims, googleTokenReply } from "./google";\n',
          replace: `export { googleIdentityClaims, googleTokenReply } from "./google";\n\n${seeded}`,
        },
      ],
      fails: /^seeded\s+function\s+packages\/contracts\/src\/index\.ts/,
    },
  ],
};
