import type { StepSeeds } from "../lib/seeds.ts";

export const artifactCheck: StepSeeds = {
  step: "pnpm artifact:check",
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
      change: "the Worker adds an AWS-format access key header to API requests",
      edits: [
        {
          file: "apps/api/src/index.ts",
          find: "      return api(request, env);\n",
          replace: [
            "      return api(",
            "        new Request(request, {",
            '          headers: { "x-seeded": "AKIASEEDEDEXAMPLE000" },',
            "        }),",
            "        env,",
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
