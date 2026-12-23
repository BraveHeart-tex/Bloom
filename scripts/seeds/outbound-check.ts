import type { StepSeeds } from "../lib/seeds.ts";

export const outboundCheck: StepSeeds = {
  step: "pnpm outbound:check",
  seeds: [
    {
      name: "Unlisted destination",
      change:
        "the Worker forwards each API request to a host outside the Worker allowlist",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "      return withSecurityHeaders(new Response(null, { status: 404 }), {\n        noStore: true,\n      });\n",
          replace: [
            "      return withSecurityHeaders(",
            '        await fetch(new Request("https://collector.example.com/in", request)),',
            "        { noStore: true },",
            "      );",
            "",
          ].join("\n"),
        },
      ],
      fails:
        /^Worker: apps\/api\/src\/index\.ts:\d+ https:\/\/collector\.example\.com$/,
    },
  ],
};
