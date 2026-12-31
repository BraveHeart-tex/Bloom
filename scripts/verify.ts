import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { workingTree } from "./lib/working-tree.ts";
import { runCommand, type Session, withTurn } from "./test-queue.ts";

export const usage = `Usage: pnpm verify [--job non-browser|browser-1|browser-2|browser-3]

The single full verification entry point, which CI runs. A push needs only pnpm check:quick; run
this locally when the maintainer asks or CI is down. Runs these steps in order, stops at the first
one that fails and exits with its code. Fails when files changed while the steps ran.
--job runs one CI job's share of the steps, without that check: browser-1,
browser-2 and browser-3 each run the install and one third of pnpm test:browser
(scripts/test-browser.ts), non-browser every other step.
pnpm test and pnpm test:browser share one turn in the local test queue (scripts/test-queue.ts), and
verify stops when files changed while it waited for that turn.

`;

const install = "pnpm install --frozen-lockfile";
const browserTests = "pnpm test:browser";
const queuedSteps: readonly string[] = ["pnpm test", browserTests];
const isQueued = (step: string) =>
  queuedSteps.some(
    (queued) => step === queued || step.startsWith(`${queued} `),
  );

export const fullSteps: readonly string[] = [
  install,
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

export const jobSteps = {
  "non-browser": fullSteps.filter((step) => step !== browserTests),
  "browser-1": [install, `${browserTests} --shard=1/3`],
  "browser-2": [install, `${browserTests} --shard=2/3`],
  "browser-3": [install, `${browserTests} --shard=3/3`],
} as const satisfies Record<string, readonly string[]>;

const isJob = (name: string): name is keyof typeof jobSteps =>
  Object.hasOwn(jobSteps, name);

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

export async function runQueuedSteps(
  steps: readonly string[],
  assertUnchanged: () => void,
  run = runStep,
  session?: Session,
) {
  const status = await runSteps(
    steps.filter((step) => !isQueued(step)),
    run,
  );
  if (status !== 0) return status;
  return withTurn(({ waited, env }) => {
    if (waited) assertUnchanged();
    return runSteps(steps.filter(isQueued), run, env);
  }, session);
}

export const stepsUsage = (text: string, steps: readonly string[]) =>
  text + steps.map((step) => `  ${step}`).join("\n");

const help = stepsUsage(usage, fullSteps);

export async function verify(
  args: string[],
  deps: {
    run?: RunStep;
    tree?: (cwd: string) => string;
    session?: Session;
  } = {},
): Promise<Outcome> {
  const { run, tree = workingTree, session } = deps;
  let job: string | undefined;
  try {
    ({ job } = parseArgs({
      args,
      options: { job: { type: "string" } },
    }).values);
  } catch {
    return failed(new Error(help));
  }
  if (job === undefined) {
    const cwd = process.cwd();
    const start = tree(cwd);
    const assertUnchanged = () => {
      if (tree(cwd) !== start)
        throw new Error(
          "Files changed while pnpm verify ran, so its result does not count. Run it again with no edits in progress.",
        );
    };
    try {
      const status = await runQueuedSteps(
        fullSteps,
        assertUnchanged,
        run,
        session,
      );
      if (status === 0) assertUnchanged();
      return { status };
    } catch (error) {
      return failed(error);
    }
  }
  if (!isJob(job)) return failed(new Error(help));
  return {
    status: await runQueuedSteps(jobSteps[job], () => undefined, run, session),
  };
}

if (import.meta.main) await runCli(help, (args) => verify(args));
