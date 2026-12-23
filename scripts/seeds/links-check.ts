import type { StepSeeds } from "../lib/seeds.ts";

export const linksCheck: StepSeeds = {
  step: "pnpm links:check",
  seeds: [
    {
      name: "Broken link",
      change: "a new doc links to a glossary file that does not exist",
      edits: [
        {
          file: "docs/seeded.md",
          create: "# Seeded\n\nSee the [glossary](glossary.md).\n",
        },
      ],
      fails:
        /^docs\/seeded\.md:3 glossary\.md: no such file or directory: docs\/glossary\.md$/,
    },
    {
      name: "Renamed heading",
      change: "a new doc links to a heading of another by its old, longer name",
      edits: [
        {
          file: "docs/seeded-gates.md",
          create: "# Seeded gates\n\n## Validation gates\n",
        },
        {
          file: "docs/seeded.md",
          create:
            "# Seeded\n\nSee the [gates](seeded-gates.md#validation-gates-engineering-obligations).\n",
        },
      ],
      fails:
        /^docs\/seeded\.md:3 .*: no heading #validation-gates-engineering-obligations in docs\/seeded-gates\.md$/,
    },
  ],
};
