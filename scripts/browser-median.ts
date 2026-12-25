import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { browserLimits } from "./lib/test-budget.ts";

export const usage = `Usage: pnpm test:browser:median

Runs \`pnpm test:browser\` five times and fails when a test's median time is over the browser test
limit (docs/agents/testing.md), naming the test, its median and the limit. Stops at the first run
with a failing test. Run by the browser-median workflow on main. Takes no arguments.`;

const runs = 5;

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

interface Timing {
  name: string;
  duration: number;
}

const median = (durations: readonly number[]) =>
  durations.toSorted((a, b) => a - b)[Math.floor(durations.length / 2)] ?? 0;

function runSuite(): readonly Timing[] {
  const folder = mkdtempSync(join(tmpdir(), "bloom-browser-median-"));
  try {
    const file = join(folder, "timings.json");
    const { status, error } = spawnSync("pnpm", ["test:browser"], {
      stdio: "inherit",
      env: { ...process.env, BROWSER_TIMINGS_FILE: file },
    });
    if (error) throw error;
    if (status !== 0) throw new Error("pnpm test:browser failed");
    return JSON.parse(readFileSync(file, "utf8")) as Timing[];
  } finally {
    rmSync(folder, { recursive: true });
  }
}

export function checkMedians(measure = runSuite): Outcome {
  const durations = new Map<string, number[]>();
  for (let run = 1; run <= runs; run++) {
    const timings = measure();
    if (!timings.length)
      throw new Error(
        `Run ${String(run)} of ${String(runs)} timed no browser test`,
      );
    for (const { name, duration } of timings)
      durations.set(name, [...(durations.get(name) ?? []), duration]);
  }
  const medians = [...durations]
    .map(([name, times]) => ({ name, time: median(times) }))
    .sort((a, b) => b.time - a.time);
  const slow = medians.filter(({ time }) => time > browserLimits.test);
  if (slow.length)
    return {
      status: 1,
      stderr: [
        `Browser tests whose median over ${String(runs)} runs is over the limit (docs/agents/testing.md):`,
        ...slow.map(
          ({ name, time }) =>
            `  ${name}: median ${seconds(time)}, over the browser test limit of ${seconds(browserLimits.test)}`,
        ),
      ].join("\n"),
    };
  const slowest = medians[0];
  return {
    status: 0,
    stdout: `Every browser test's median over ${String(runs)} runs is within ${seconds(browserLimits.test)}. Slowest: ${slowest?.name ?? ""}, ${seconds(slowest?.time ?? 0)}.`,
  };
}

if (import.meta.main) {
  await runCli(usage, (args) =>
    args.length ? failed(new Error(usage)) : checkMedians(),
  );
}
