import type { StepSeeds } from "../lib/seeds.ts";

export const artifactCheck: StepSeeds = {
  step: "pnpm artifact:check",
  needsBuild: true,
  seeds: [
    {
      name: "Remote script",
      change: "the web shell loads a widget script from another origin",
      edits: [
        {
          file: "apps/web/index.html",
          find: "    <title>Bloom</title>\n",
          replace:
            '    <title>Bloom</title>\n    <script src="https://cdn.example.com/widget.js"></script>\n',
        },
      ],
      fails:
        /^apps\/web\/dist\/index\.html: remote script https:\/\/cdn\.example\.com\/widget\.js$/,
    },
    {
      name: "Prohibited SDK",
      change: "the web client sets the Hotjar session-replay global",
      edits: [
        {
          file: "apps/web/src/main.tsx",
          find: 'const root = document.getElementById("root");\n',
          replace:
            'Reflect.set(globalThis, "_hjSettings", { hjid: 0 });\n\nconst root = document.getElementById("root");\n',
        },
      ],
      fails:
        /^apps\/web\/dist\/assets\/index-[\w-]+\.js: prohibited SDK Hotjar \(session replay: _hjSettings\)$/,
    },
    {
      name: "Secret string",
      change:
        "the Worker answers API requests with an AWS-format access key in a header",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "      return withSecurityHeaders(new Response(null, { status: 404 }), {\n        noStore: true,\n      });\n",
          replace: [
            "      return withSecurityHeaders(",
            "        new Response(null, {",
            "          status: 404,",
            '          headers: { "x-seeded": "AKIASEEDEDEXAMPLE000" },',
            "        }),",
            "        { noStore: true },",
            "      );",
            "",
          ].join("\n"),
        },
      ],
      fails:
        /^apps\/api\/dist\/index\.js: secret-looking value \(AWS access key\)$/,
    },
  ],
};
