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
  ],
};
