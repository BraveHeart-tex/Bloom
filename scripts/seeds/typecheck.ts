import type { StepSeeds } from "../lib/seeds.ts";

export const typecheck: StepSeeds = {
  step: "pnpm typecheck",
  seeds: [
    {
      name: "Type",
      change: '`export const seeded: number = "one"` in a new domain file',
      edits: [
        {
          file: "packages/domain/src/seeded.ts",
          create: 'export const seeded: number = "one";\n',
        },
      ],
      fails:
        /^packages\/domain\/src\/seeded\.ts\(1,14\): error TS2322: Type 'string' is not assignable to type 'number'/,
    },
  ],
};
