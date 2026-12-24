import { failed, runCli } from "./lib/cli.ts";
import { recordVerify } from "./verify-tree.ts";
import { runSteps, stepsUsage } from "./verify.ts";

const usage = `Usage: pnpm verify:markdown

Runs the steps of CI's \`Markdown checks\` job in order, stops at the first one that fails and
exits with its code. Takes no arguments. When every step passes and no file changed meanwhile, it
records a Markdown pass for the tree. The pre-push hook accepts that pass only for a commit whose
diff from its merge base with origin/main selects Markdown mode (docs/agents/verification.md,
under Verify modes); any other commit needs pnpm verify.

`;

export const markdownSteps: readonly string[] = [
  "pnpm install --frozen-lockfile",
  "pnpm format:check",
  "pnpm links:check",
];

if (import.meta.main) {
  const help = stepsUsage(usage, markdownSteps);
  await runCli(help, (args) =>
    args.length
      ? failed(new Error(help))
      : recordVerify(process.cwd(), "markdown", () => runSteps(markdownSteps)),
  );
}
