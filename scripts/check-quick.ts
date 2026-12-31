import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { commandRunner } from "./lib/runner.ts";
import { workingTree } from "./lib/working-tree.ts";
import { runCommand, type Session, withTurn } from "./test-queue.ts";
import { relatedTests } from "./test-related.ts";
import { classifyDiff } from "./verify-mode.ts";

export const usage = `Usage: pnpm check:quick

Runs the fast checks for what the branch changed since its merge base with origin/main, uncommitted
and untracked files included. Takes one turn in the local test queue (scripts/test-queue.ts) for the
whole run, stops at the first step that fails and exits with its code:

  pnpm lint:changed <merge base>
  pnpm typecheck
  pnpm knip
  pnpm outbound:check
  pnpm build            only when a selected test reads built files
  pnpm test <files>     the new and changed tests, and those that reach a changed file, which
                        pnpm test:related finds too, in every Vitest project

A change that selects Markdown mode (docs/agents/verify-modes.md) runs pnpm verify:markdown
instead. It runs no browser tests: a web change ends with a reminder to run the affected spec.
Run it before each push. CI runs the full pnpm verify and gates the merge.`;

const READS_BUILD = new Set([
  "scripts/artifact-hash.test.ts",
  "tests/worker-serves-web.test.ts",
]);
const WEB = /^apps\/web\/(src|browser-tests)\//;
const REMINDER =
  "check:quick runs no browser tests. This change touches the web app: run the affected spec with pnpm test:browser <spec>.";

type Step = readonly [command: string, ...args: string[]];

interface Options {
  cwd?: string;
  session?: Session;
  run?: (step: Step, env: NodeJS.ProcessEnv) => number | Promise<number>;
  select?: (files: readonly string[], cwd: string) => Promise<string[]>;
}

function changes(cwd: string) {
  const runner = commandRunner(cwd);
  const base = runner.text("git", ["merge-base", "origin/main", "HEAD"]).trim();
  const diff = (...args: string[]) =>
    runner.text("git", ["diff", "-z", ...args, base, tree]);
  const tree = workingTree(cwd);
  const names = (...args: string[]) =>
    diff("--name-only", "--no-renames", ...args)
      .split("\0")
      .filter(Boolean);
  return {
    base,
    touched: names(),
    present: names("--diff-filter=d"),
    mode: classifyDiff(diff("--raw", "-M", "--no-abbrev")).mode,
  };
}

export async function checkQuick(
  args: readonly string[],
  {
    cwd = process.cwd(),
    session,
    run = ([command, ...rest], env) => runCommand(command, rest, env),
    select = relatedTests,
  }: Options = {},
): Promise<Outcome> {
  if (args.length) return failed(new Error(usage));
  return withTurn(async (turn) => {
    const env = { ...turn.env };
    const runAll = async (steps: readonly Step[]) => {
      for (const step of steps) {
        const status = await run(step, env);
        if (status !== 0) return status;
      }
      return 0;
    };
    const { base, touched, present, mode } = changes(cwd);
    if (!touched.length)
      return { status: 0, stdout: "Nothing changed since origin/main." };
    if (mode === "markdown")
      return { status: await runAll([["pnpm", "verify:markdown"]]) };

    const checked = await runAll([
      ["pnpm", "lint:changed", base],
      ["pnpm", "typecheck"],
      ["pnpm", "knip"],
      ["pnpm", "outbound:check"],
    ]);
    if (checked !== 0) return { status: checked };

    const tests = await select(present, cwd);
    const steps: Step[] = [];
    if (tests.some((file) => READS_BUILD.has(file)))
      steps.push(["pnpm", "build"]);
    if (tests.length) steps.push(["pnpm", "test", ...tests]);
    const status = await runAll(steps);
    if (status !== 0 || !touched.some((file) => WEB.test(file)))
      return { status };
    return { status, stdout: REMINDER };
  }, session);
}

if (import.meta.main) await runCli(usage, (args) => checkQuick(args));
