import {
  listSpecs,
  recordedTimes,
  type SpecTimes,
  splitSpecs,
} from "./lib/browser-shards.ts";
import { runCli } from "./lib/cli.ts";
import { runCommand } from "./test-queue.ts";

export const usage = `Usage: pnpm test:browser [--shard=<n>/<total> | <playwright test arguments>]

Runs the browser tests. --shard runs one part of the suite, split by the recorded time of each spec
file (docs/agents/testing.md), and takes no other argument. Without it, every argument goes to
\`playwright test\`.`;

export function playwrightArgs(
  args: readonly string[],
  files: readonly string[] = listSpecs(),
  times: SpecTimes = recordedTimes(),
) {
  const base = ["test", "--config", "browser-tests"];
  if (!args.some((arg) => arg.startsWith("--shard"))) return [...base, ...args];
  const [, shard, total] = /^--shard=(\d+)\/(\d+)$/.exec(args.join(" ")) ?? [];
  const specs = total
    ? splitSpecs(files, times, Number(total))[Number(shard) - 1]
    : undefined;
  if (!specs?.files.length) throw new Error(usage);
  return [
    ...base,
    ...specs.files.map(
      (file) => `/browser-tests/${file.replaceAll(".", "\\.")}$`,
    ),
  ];
}

if (import.meta.main)
  await runCli(usage, async (args) => ({
    status: await runCommand("playwright", playwrightArgs(args), process.env),
  }));
