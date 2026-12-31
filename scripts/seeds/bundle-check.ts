import type { StepSeeds } from "../lib/seeds.ts";

export const bundleCheck: StepSeeds = {
  step: "pnpm bundle:check",
  seeds: [
    {
      name: "Domain code in the Worker",
      change:
        "the Worker uses domain code re-exported through `tests/`, which import lint misses",
      edits: [
        {
          file: "tests/seeded-dates.ts",
          create:
            'export { parseCalendarDate } from "../packages/domain/src/index";\n',
        },
        {
          file: "apps/api/src/index.ts",
          append: [
            "",
            'import { parseCalendarDate } from "../../../tests/seeded-dates";',
            "",
            'Reflect.set(globalThis, "seeded", parseCalendarDate);',
            "",
          ].join("\n"),
        },
      ],
      fails: /^packages\/domain\/src\/calendar-date\.ts \(\d+ bytes\)$/,
    },
    {
      name: "A test prediction policy in the web app",
      change:
        "the web app uses a test policy re-exported through `tests/`, which import lint misses",
      edits: [
        {
          file: "tests/seeded-policies.ts",
          create:
            'export { availablePolicies } from "../packages/domain/src/test-support/prediction-policies";\n',
        },
        {
          file: "apps/web/src/main.tsx",
          append: [
            "",
            'import { availablePolicies } from "../../../tests/seeded-policies";',
            "",
            'Reflect.set(globalThis, "seeded", availablePolicies);',
            "",
          ].join("\n"),
        },
      ],
      fails: /^assets\/index-[\w-]+\.js$/,
    },
  ],
};
