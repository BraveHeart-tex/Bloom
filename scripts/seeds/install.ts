import type { StepSeeds } from "../lib/seeds.ts";

export const install: StepSeeds = {
  step: "pnpm install --frozen-lockfile",
  seeds: [
    {
      name: "Lockfile drift",
      change: "catalog `vite: 8.4.4` → `8.4.3`",
      edits: [
        {
          file: "pnpm-workspace.yaml",
          find: "  vite: 8.4.4\n",
          replace: "  vite: 8.4.3\n",
        },
      ],
      fails: /Cannot proceed with the frozen installation/,
    },
    {
      name: "Unreviewed install script",
      change: "`esbuild: false` removed from `allowBuilds`",
      edits: [
        {
          file: "pnpm-workspace.yaml",
          find: "  esbuild: false\n",
          replace: "",
        },
      ],
      fails: /Ignored build scripts: esbuild/,
    },
  ],
};
