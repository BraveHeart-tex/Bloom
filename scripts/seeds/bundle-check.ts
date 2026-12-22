import type { StepSeeds } from "../lib/seeds.ts";

export const bundleCheck: StepSeeds = {
  step: "pnpm bundle:check",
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
          find: "export default {\n  fetch() {\n    return new Response(null, { status: 404 });",
          replace: [
            'import { parseCalendarDate } from "../../../tests/seeded-dates";',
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
