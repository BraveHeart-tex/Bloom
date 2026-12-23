import type { StepSeeds } from "../lib/seeds.ts";

export const linksCheck: StepSeeds = {
  step: "pnpm links:check",
  seeds: [
    {
      name: "Broken link",
      change: "the README links to a glossary file that does not exist",
      edits: [
        {
          file: "README.md",
          find: "[Domain glossary](GLOSSARY.md)",
          replace: "[Domain glossary](docs/glossary.md)",
        },
      ],
      fails:
        /^README\.md:\d+ docs\/glossary\.md: no such file or directory: docs\/glossary\.md$/,
    },
    {
      name: "Renamed heading",
      change: "a spec heading loses its suffix while links still name it",
      edits: [
        {
          file: "docs/spec/gates.md",
          find: "### Validation gates (engineering obligations)",
          replace: "### Validation gates",
        },
      ],
      fails:
        /: no heading #validation-gates-engineering-obligations in docs\/spec\/gates\.md$/,
    },
  ],
};
