import { writeFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { type SpecTimes, timesFile } from "./lib/browser-shards.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm test:browser:times <run id>...

Records each browser spec file's test time in scripts/lib/browser-times.json, which splits the
browser shards: its median over the given full verify runs, read from the logs of their browser
jobs. Give at least three recent runs (docs/agents/testing.md).`;

const passed =
  /✓ +\d+ \[webkit\] › (?:browser-tests\/)?(\S+?):\d+:\d+ › .+ \(([\d.]+)(ms|s|m)\)$/;
const inSeconds = { ms: 0.001, s: 1, m: 60 };

function specTimes(log: string) {
  const times = new Map<string, number>();
  for (const line of stripVTControlCharacters(log).split(/\r?\n/)) {
    const [, file, time, unit] = passed.exec(line) ?? [];
    if (file)
      times.set(
        file,
        (times.get(file) ?? 0) +
          Number(time) * inSeconds[unit as keyof typeof inSeconds],
      );
  }
  return times;
}

async function readRun(run: string, runner: Runner) {
  const { jobs } = JSON.parse(
    runner.text("gh", ["run", "view", run, "--repo", repo, "--json", "jobs"]),
  ) as { jobs: { name: string; databaseId: number; conclusion: string }[] };
  const shards = jobs.filter(({ name }) => /\(browser \d\/\d\)$/.test(name));
  if (
    !shards.length ||
    shards.some(({ conclusion }) => conclusion !== "success")
  )
    throw new Error(`Run ${run} has no browser jobs that all passed`);
  const logs = await Promise.all(
    shards.map(async ({ databaseId }) => {
      const { status, output } = await runner.run("gh", [
        ...["run", "view", "--job", String(databaseId), "--log"],
        ...["--repo", repo],
      ]);
      if (status !== 0) throw new Error(output);
      return output;
    }),
  );
  const times = specTimes(logs.join("\n"));
  if (!times.size) throw new Error(`Run ${run} timed no browser test`);
  return times;
}

const median = (values: readonly number[]) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  return (
    ((sorted[Math.ceil(middle) - 1] ?? 0) + (sorted[Math.floor(middle)] ?? 0)) /
    2
  );
};

export async function recordTimes(
  runs: readonly string[],
  runner: Runner = systemRunner,
  write = (times: SpecTimes) => {
    writeFileSync(timesFile, `${JSON.stringify(times, null, 2)}\n`);
  },
): Promise<Outcome> {
  if (!runs.length || runs.some((run) => !/^\d+$/.test(run)))
    return failed(new Error(usage));
  const measured = await Promise.all(runs.map((run) => readRun(run, runner)));
  const files = [...new Set(measured.flatMap((times) => [...times.keys()]))];
  write(
    Object.fromEntries(
      files
        .sort()
        .map((file) => [
          file,
          Number(
            median(measured.flatMap((times) => times.get(file) ?? [])).toFixed(
              1,
            ),
          ),
        ]),
    ),
  );
  return {
    status: 0,
    stdout: `Recorded ${String(files.length)} spec files from ${String(runs.length)} runs.`,
  };
}

if (import.meta.main) await runCli(usage, (args) => recordTimes(args));
