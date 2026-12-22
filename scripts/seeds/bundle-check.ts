import type { StepSeeds } from "../lib/seeds.ts";

export const bundleCheck: StepSeeds = {
  step: "pnpm bundle:check",
  seeds: [
    {
      name: "Domain code in the Worker",
      change: "Worker `fetch()` parses a date with `@bloom/domain` code",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "export default {\n  fetch() {\n    return new Response(null, { status: 404 });",
          replace: [
            'import { parseCalendarDate } from "../../../packages/domain/src/index";',
            "",
            "export default {",
            "  fetch(request) {",
            "    const date = parseCalendarDate(new URL(request.url).search);",
            "    return new Response(String(date), { status: 404 });",
          ].join("\n"),
        },
      ],
      fails: /^packages\/domain\/src\/calendar-date\.ts \(\d+ bytes\)$/,
    },
  ],
};
