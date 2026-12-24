import type { StepSeeds } from "../lib/seeds.ts";

export const artifactCheck: StepSeeds = {
  step: "pnpm artifact:check",
  needsBuild: true,
  seeds: [
    {
      name: "Remote script",
      change: "a new public page loads a widget script from another origin",
      edits: [
        {
          file: "apps/web/public/seeded.html",
          create: [
            "<!doctype html>",
            '<html lang="en">',
            "  <head>",
            '    <meta charset="utf-8" />',
            "    <title>Seeded</title>",
            '    <script src="https://cdn.example.com/widget.js"></script>',
            "  </head>",
            "  <body></body>",
            "</html>",
            "",
          ].join("\n"),
        },
      ],
      fails:
        /^apps\/web\/dist\/seeded\.html: remote script https:\/\/cdn\.example\.com\/widget\.js$/,
    },
    {
      name: "Secret string",
      change: "the Worker sets a global to an AWS-format access key",
      edits: [
        {
          file: "apps/api/src/index.ts",
          append:
            '\nReflect.set(globalThis, "seeded", "AKIASEEDEDEXAMPLE000");\n',
        },
      ],
      fails:
        /^apps\/api\/dist\/index\.js: secret-looking value \(AWS access key\)$/,
    },
  ],
};
