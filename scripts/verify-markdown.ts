import { failed, runCli } from "./lib/cli.ts";
import { runSteps, stepsUsage } from "./verify.ts";

export const usage = `Usage: pnpm verify:markdown

Runs the steps of CI's \`Markdown checks\` job in order, stops at the first one that fails and
exits with its code. Takes no arguments. pnpm check:quick runs it for a change that selects Markdown
mode (docs/agents/verify-modes.md).

`;

export const markdownSteps: readonly string[] = [
  "pnpm install --frozen-lockfile",
  "pnpm format:check",
  "pnpm links:check",
];

if (import.meta.main) {
  const help = stepsUsage(usage, markdownSteps);
  await runCli(help, async (args) =>
    args.length
      ? failed(new Error(help))
      : { status: await runSteps(markdownSteps) },
  );
}
