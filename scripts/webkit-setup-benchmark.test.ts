import { expect, test } from "vitest";
import { fakeRunner } from "./test-support/fake-runner.ts";
import { webkitSetupBenchmark } from "./webkit-setup-benchmark.ts";

const at = (seconds: number) => new Date(seconds * 1000).toISOString();

const environmentSteps = {
  apt: "Install WebKit's system packages",
  container: "Initialize containers",
};

function job(
  setup: keyof typeof environmentSteps,
  [shard, sample]: [number, number],
  [environment, start, browser]: [number, number, number],
  conclusion = "success",
) {
  return JSON.stringify({
    name: `${setup} (browser ${String(shard)}/2, sample ${String(sample)})`,
    run_attempt: 1,
    conclusion,
    started_at: at(0),
    steps: [
      {
        name: environmentSteps[setup],
        started_at: at(2),
        completed_at: at(2 + environment),
      },
      {
        name: "Browser tests",
        started_at: at(start),
        completed_at: at(start + browser),
      },
    ],
  });
}

const report = (...jobs: string[]) =>
  webkitSetupBenchmark(
    ["7"],
    fakeRunner([["gh api --paginate", jobs.join("\n")]]).runner,
  );

test("reports each setup's sample count, median and range, with the slower half as the critical path", () => {
  const { status, stdout } = report(
    job("apt", [1, 1], [40, 60, 50]),
    job("apt", [2, 1], [44, 64, 56]),
    job("apt", [1, 2], [30, 50, 70]),
    job("apt", [2, 2], [50, 70, 40]),
    job("container", [1, 1], [25, 40, 45]),
    job("container", [2, 1], [31, 45, 55]),
    JSON.stringify({ name: "Compare", conclusion: null, steps: [] }),
  );

  expect(status).toBe(0);
  expect(stdout?.split("\n")).toEqual([
    "| Seconds: median (range), n | apt | container |",
    "| --- | --- | --- |",
    "| WebKit packages: apt step or cold image pull | 42 (30-50), n=4 | 28 (25-31), n=2 |",
    "| Setup: job start to browser command | 62 (50-70), n=4 | 42.5 (40-45), n=2 |",
    "| Browser command | 53 (40-70), n=4 | 50 (45-55), n=2 |",
    "| Critical path: slower half, job start to browser command end | 120 (120-120), n=2 | 100 (100-100), n=1 |",
  ]);
});

test("leaves out a sample with a failed half and names the job", () => {
  const { stdout } = report(
    job("apt", [1, 1], [40, 60, 50]),
    job("apt", [2, 1], [40, 60, 50], "failure"),
    job("apt", [1, 2], [30, 50, 50]),
    job("apt", [2, 2], [30, 50, 50]),
    job("container", [1, 1], [25, 40, 45]),
    job("container", [2, 1], [25, 40, 45]),
  );

  expect(stdout).toContain("100 (100-100), n=1 | 85 (85-85), n=1");
  expect(stdout).toContain(
    "Left out, a half did not pass: apt attempt 1 sample 1 of run 7",
  );
});

test("fails when a setup has no complete sample", () => {
  expect(() => report(job("apt", [1, 1], [40, 60, 50]))).toThrow(
    "apt has no sample with both halves passed",
  );
});
