import type { StepSeeds } from "../lib/seeds.ts";

export const typecheck: StepSeeds = {
  step: "pnpm typecheck",
  seeds: [
    {
      name: "Type",
      change: '`export const seeded: number = "one"` in `app.tsx`',
      edits: [
        {
          file: "apps/web/src/app.tsx",
          find: "export function App() {",
          replace:
            'export const seeded: number = "one";\n\nexport function App() {',
        },
      ],
      fails: /error TS2322: Type 'string' is not assignable to type 'number'/,
    },
  ],
};
