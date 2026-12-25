import { failed, runCli } from "./lib/cli.ts";
import { runCommand, type Session, withTurn } from "./test-queue.ts";
import { recordVerify } from "./verify-tree.ts";

export const usage = `Usage: pnpm verify

The single full verification entry point, which CI runs too. Runs these steps in order, stops at
the first one that fails and exits with its code. Takes no arguments. When every step passes and
no file changed meanwhile, it records the tree, so the pre-push hook accepts a commit of it.
pnpm test and pnpm test:browser share one turn in the local test queue (scripts/test-queue.ts), and
verify stops when files changed while it waited for that turn.

`;

const queuedSteps: readonly string[] = ["pnpm test", "pnpm test:browser"];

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
  ...queuedSteps,
];

type RunStep = (
  step: string,
  env: NodeJS.ProcessEnv,
) => number | Promise<number>;

const runStep: RunStep = (step, env) => {
  const [command = "", ...args] = step.split(" ");
  return runCommand(command, args, env);
};

export async function runSteps(
  steps: readonly string[],
  run = runStep,
  env = process.env,
) {
  for (const step of steps) {
    const status = await run(step, env);
    if (status !== 0) return status;
  }
  return 0;
}

export async function runFullSteps(
  assertUnchanged: () => void,
  run = runStep,
  session?: Session,
) {
  const status = await runSteps(
    fullSteps.filter((step) => !queuedSteps.includes(step)),
    run,
  );
  if (status !== 0) return status;
  return withTurn(({ waited, env }) => {
    if (waited) assertUnchanged();
    return runSteps(queuedSteps, run, env);
  }, session);
}

export const stepsUsage = (text: string, steps: readonly string[]) =>
  text + steps.map((step) => `  ${step}`).join("\n");

if (import.meta.main) {
  const help = stepsUsage(usage, fullSteps);
  await runCli(help, (args) =>
    args.length
      ? failed(new Error(help))
      : recordVerify(process.cwd(), "full", runFullSteps),
  );
}
