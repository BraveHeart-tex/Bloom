import type { StepSeeds } from "../lib/seeds.ts";

export const bundleCheck: StepSeeds = {
  step: "pnpm bundle:check",
  needsBuild: true,
  seeds: [
    {
      name: "Domain code in the Worker",
      change:
        "Worker `fetch()` parses a date with domain code re-exported through `tests/`, which import lint misses",
      edits: [
        {
          file: "tests/seeded-dates.ts",
          create:
            'export { parseCalendarDate } from "../packages/domain/src/index";\n',
        },
        {
          file: "apps/api/src/index.ts",
          find: 'import { withSecurityHeaders } from "./security-headers";\n',
          replace: [
            'import { parseCalendarDate } from "../../../tests/seeded-dates";',
            'import { withSecurityHeaders } from "./security-headers";',
            "",
          ].join("\n"),
        },
        {
          file: "apps/api/src/index.ts",
          find: "      return withSecurityHeaders(new Response(null, { status: 404 }), {\n        noStore: true,\n      });\n",
          replace: [
            "      const date = parseCalendarDate(new URL(request.url).search);",
            "      return withSecurityHeaders(new Response(String(date), { status: 404 }), {",
            "        noStore: true,",
            "      });",
            "",
          ].join("\n"),
        },
      ],
      fails: /^packages\/domain\/src\/calendar-date\.ts \(\d+ bytes\)$/,
    },
  ],
};
