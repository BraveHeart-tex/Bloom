import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm webkit-setup:benchmark <run id>...

Reports the timings of one or more webkit-setup-benchmark workflow runs, pooled, as a Markdown
table: the browser jobs' apt setup against Playwright's container image. Times are GitHub's own
step times, in whole seconds. A sample is both halves of the browser tests in one setup; one with
a half that did not pass is left out and named.`;

const setups = {
  apt: "Install WebKit's system packages",
  container: "Initialize containers",
};
type Setup = keyof typeof setups;

interface Step {
  name: string;
  started_at: string;
  completed_at: string;
}

interface Job {
  name: string;
  run_attempt: number;
  conclusion: string | null;
  started_at: string;
  steps: readonly Step[];
}

interface Half {
  packages: number;
  setup: number;
  browser: number;
  total: number;
}

const JOB = /^(apt|container) \(browser \d\/2, sample (\d+)\)$/;

const seconds = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 1000;

function timed(job: Job, setup: Setup): Half {
  const step = (name: string) => {
    const found = job.steps.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`${job.name} has no step "${name}"`);
    return found;
  };
  const packages = step(setups[setup]);
  const browser = step("Browser tests");
  return {
    packages: seconds(packages.started_at, packages.completed_at),
    setup: seconds(job.started_at, browser.started_at),
    browser: seconds(browser.started_at, browser.completed_at),
    total: seconds(job.started_at, browser.completed_at),
  };
}

function summary(times: readonly number[]) {
  const sorted = times.toSorted((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  const median =
    ((sorted[Math.floor(middle)] ?? 0) + (sorted[Math.ceil(middle)] ?? 0)) / 2;
  return `${String(median)} (${String(sorted[0])}-${String(sorted.at(-1))}), n=${String(sorted.length)}`;
}

function readSamples(runs: readonly string[], runner: Runner) {
  const samples = new Map<string, { setup: Setup; jobs: Job[] }>();
  for (const run of runs) {
    const lines = runner.text("gh", [
      "api",
      "--paginate",
      `repos/${repo}/actions/runs/${run}/jobs?filter=all&per_page=100`,
      "--jq",
      ".jobs[] | {name, run_attempt, conclusion, started_at, steps}",
    ]);
    for (const line of lines.split("\n").filter(Boolean)) {
      const job = JSON.parse(line) as Job;
      const [, setup, sample] = JOB.exec(job.name) ?? [];
      if (!setup || !sample) continue;
      const key = `${setup} attempt ${String(job.run_attempt)} sample ${sample} of run ${run}`;
      const entry = samples.get(key) ?? { setup: setup as Setup, jobs: [] };
      entry.jobs.push(job);
      samples.set(key, entry);
    }
  }
  return samples;
}

export function webkitSetupBenchmark(
  args: readonly string[],
  runner: Runner,
): Outcome {
  if (!args.length || !args.every((arg) => /^\d+$/.test(arg)))
    return failed(new Error(usage));
  const complete: Record<Setup, Half[][]> = { apt: [], container: [] };
  const leftOut: string[] = [];
  for (const [key, { setup, jobs }] of readSamples(args, runner)) {
    if (
      jobs.length === 2 &&
      jobs.every(({ conclusion }) => conclusion === "success")
    )
      complete[setup].push(jobs.map((job) => timed(job, setup)));
    else leftOut.push(key);
  }
  for (const [setup, samples] of Object.entries(complete))
    if (!samples.length)
      throw new Error(`${setup} has no sample with both halves passed`);

  const row = (label: string, times: (samples: Half[][]) => number[]) =>
    `| ${label} | ${summary(times(complete.apt))} | ${summary(times(complete.container))} |`;
  const each = (field: keyof Half) => (samples: Half[][]) =>
    samples.flat().map((half) => half[field]);
  return {
    status: 0,
    stdout: [
      "| Seconds: median (range), n | apt | container |",
      "| --- | --- | --- |",
      row("WebKit packages: apt step or cold image pull", each("packages")),
      row("Setup: job start to browser command", each("setup")),
      row("Browser command", each("browser")),
      row(
        "Critical path: slower half, job start to browser command end",
        (samples) =>
          samples.map((halves) => Math.max(...halves.map((h) => h.total))),
      ),
      ...(leftOut.length
        ? ["", `Left out, a half did not pass: ${leftOut.join("; ")}`]
        : []),
    ].join("\n"),
  };
}

if (import.meta.main)
  await runCli(usage, (args) => webkitSetupBenchmark(args, systemRunner));
