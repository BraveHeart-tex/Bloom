import { spawnSync } from "node:child_process";
import { constants } from "node:os";
import { failed, runCli } from "./lib/cli.ts";
import { recordVerify } from "./verify-tree.ts";

export const usage = `Usage: pnpm verify

The single full verification entry point, which CI runs too. Runs these steps in order, stops at
the first one that fails and exits with its code. Takes no arguments. When every step passes and
no file changed meanwhile, it records the tree, so the pre-push hook accepts a commit of it.

`;

export const fullSteps: readonly string[] = [
  "pnpm install --frozen-lockfile",
  "pnpm format:check",
  "pnpm links:check",
  "pnpm typecheck",
  "pnpm types:check",
  "pnpm lint",
  "pnpm knip",
  "pnpm build",
  "pnpm bundle:check",
  "pnpm artifact:check",
  "pnpm outbound:check",
  "pnpm test",
  "pnpm test:browser",
];

function runStep(step: string) {
  const [command = "", ...args] = step.split(" ");
  const { status, signal, error } = spawnSync(command, args, {
    stdio: "inherit",
  });
  if (error) throw error;
  return status ?? 128 + (signal ? constants.signals[signal] : 0);
}

export function runSteps(steps: readonly string[], run = runStep) {
  for (const step of steps) {
    const status = run(step);
    if (status !== 0) return status;
  }
  return 0;
}

export const stepsUsage = (text: string, steps: readonly string[]) =>
  text + steps.map((step) => `  ${step}`).join("\n");

if (import.meta.main) {
  const help = stepsUsage(usage, fullSteps);
  await runCli(help, (args) =>
    args.length
      ? failed(new Error(help))
      : recordVerify(process.cwd(), "full", () => runSteps(fullSteps)),
  );
}
