import type { StepSeeds } from "../lib/seeds.ts";

export const build: StepSeeds = {
  step: "pnpm build",
  seeds: [
    {
      name: "Build error",
      change: "`assets.directory` → `../web/missing`",
      edits: [
        {
          file: "apps/api/wrangler.jsonc",
          find: '"directory": "../web/dist"',
          replace: '"directory": "../web/missing"',
        },
      ],
      fails: /The directory specified by the "assets\.directory" field/,
    },
  ],
};
