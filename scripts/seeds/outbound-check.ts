import type { StepSeeds } from "../lib/seeds.ts";

export const outboundCheck: StepSeeds = {
  step: "pnpm outbound:check",
  seeds: [
    {
      name: "Unlisted destination",
      change: "a new public page links to a host outside the browser allowlist",
      edits: [
        {
          file: "apps/web/public/seeded.html",
          create: [
            "<!doctype html>",
            '<html lang="en">',
            "  <head>",
            '    <meta charset="utf-8" />',
            "    <title>Seeded</title>",
            "  </head>",
            "  <body>",
            '    <a href="https://collector.example.com/in">Seeded</a>',
            "  </body>",
            "</html>",
            "",
          ].join("\n"),
        },
      ],
      fails:
        /^browser: apps\/web\/public\/seeded\.html:\d+ https:\/\/collector\.example\.com$/,
    },
  ],
};
