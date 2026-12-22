import type { StepSeeds } from "../lib/seeds.ts";

export const typesCheck: StepSeeds = {
  step: "pnpm types:check",
  seeds: [
    {
      name: "Stale Env",
      change:
        "a `SEEDED` var in `wrangler.jsonc` without regenerating `worker-configuration.d.ts`",
      edits: [
        {
          file: "apps/api/wrangler.jsonc",
          find: '  "send_metrics": false,\n',
          replace: '  "send_metrics": false,\n  "vars": { "SEEDED": "one" },\n',
        },
      ],
      fails:
        /^apps\/api\/worker-configuration\.d\.ts differs from 'wrangler types --include-runtime=false' at line 2:$/,
    },
  ],
};
