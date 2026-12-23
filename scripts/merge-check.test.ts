import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  judgeMergeCheck,
  MISSING_AFTER,
  MODE_JOBS,
  MODE_PROOF,
  runMergeCheck,
  TIMEOUT,
  type VerifyJob,
  type VerifyRun,
} from "./merge-check.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const head = {
  sha: "a".repeat(40),
  branch: "feature",
  repository: "BraveHeart-tex/Bloom",
};
const passedMetadata = JSON.stringify({
  "commit-metadata": { result: "success", outputs: {} },
});

function run(overrides: Partial<VerifyRun> = {}): VerifyRun {
  return {
    id: 10,
    head_sha: head.sha,
    head_branch: head.branch,
    head_repository: { full_name: head.repository },
    event: "pull_request",
    status: "completed",
    conclusion: "success",
    html_url: "https://github.com/BraveHeart-tex/Bloom/actions/runs/10",
    ...overrides,
  };
}

const job = (name: string, conclusion: string | null = "success") => ({
  name,
  conclusion,
});
const fullJobs: VerifyJob[] = [
  job("Select verify mode"),
  job("Verify mode: full"),
  job("Markdown checks", "skipped"),
  job("Full verify"),
];
const markdownJobs: VerifyJob[] = [
  job("Select verify mode"),
  job("Verify mode: markdown"),
  job("Markdown checks"),
  job("Full verify", "skipped"),
];

const judge = (
  runs: VerifyRun[],
  elapsed = 0,
  needs = passedMetadata,
  jobs: VerifyJob[] | undefined = fullJobs,
) => judgeMergeCheck({ needs, runs, jobs, head, elapsed });
const judgeJobs = (jobs: VerifyJob[] | undefined) =>
  judgeMergeCheck({
    needs: passedMetadata,
    runs: [run()],
    jobs,
    head,
    elapsed: 0,
  });

test("passes when metadata and the exact-head full verify run both succeeded", () => {
  expect(judge([run()])).toEqual({
    result: "passed",
    run: run(),
    reason: `verify run 10 succeeded in full mode for ${head.sha}`,
  });
});

test("passes a markdown run whose mode proof and Markdown checks succeeded and full job skipped", () => {
  expect(judgeJobs(markdownJobs)).toEqual({
    result: "passed",
    run: run(),
    reason: `verify run 10 succeeded in markdown mode for ${head.sha}`,
  });
});

test("passes when the other mode's jobs are absent rather than skipped", () => {
  expect(
    judgeJobs([job("Verify mode: markdown"), job("Markdown checks")]).result,
  ).toBe("passed");
});

const url = "https://github.com/BraveHeart-tex/Bloom/actions/runs/10";

test.each([
  ["no job list", undefined, "has no job list"],
  [
    "no mode proof, only skipped heavy jobs",
    [job("Markdown checks", "skipped"), job("Full verify", "skipped")],
    "published 0 `Verify mode: ` jobs, not exactly one",
  ],
  [
    "two mode proofs",
    [...markdownJobs, job("Verify mode: full")],
    "published 2 `Verify mode: ` jobs, not exactly one",
  ],
  [
    "a skipped mode proof",
    [job("Verify mode: ", "skipped"), job("Full verify", "skipped")],
    "`Verify mode: ` concluded skipped",
  ],
  [
    "an empty mode",
    [job("Verify mode: "), job("Full verify")],
    'selected unknown mode ""',
  ],
  [
    "an unknown mode",
    [job("Verify mode: quick"), job("Full verify")],
    'selected unknown mode "quick"',
  ],
  [
    "markdown mode with Markdown checks skipped",
    [job("Verify mode: markdown"), job("Markdown checks", "skipped")],
    "in markdown mode: Markdown checks concluded skipped",
  ],
  [
    "markdown mode with Markdown checks missing",
    [job("Verify mode: markdown"), job("Full verify", "skipped")],
    "in markdown mode: Markdown checks is missing",
  ],
  [
    "markdown mode with the full job also run",
    [job("Verify mode: markdown"), job("Markdown checks"), job("Full verify")],
    "in markdown mode: full-mode job Full verify concluded success, not skipped",
  ],
  [
    "full mode with the full job skipped",
    [job("Verify mode: full"), job("Full verify", "skipped")],
    "in full mode: Full verify concluded skipped",
  ],
  [
    "full mode with Markdown checks also run",
    [job("Verify mode: full"), job("Full verify"), job("Markdown checks")],
    "in full mode: markdown-mode job Markdown checks concluded success, not skipped",
  ],
])("fails a green run with %s", (_name, jobs, reason) => {
  expect(judgeJobs(jobs)).toEqual({
    result: "failed",
    run: run(),
    reason: `verify run 10 ${reason}: ${url}`,
  });
});

test("names the jobs the verify workflow publishes", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  );
  const names = [...workflow.matchAll(/^ {4}name: (.+)$/gm)].map(
    ([, name = ""]) => name,
  );

  expect(names).toEqual([
    "Select verify mode",
    `"${MODE_PROOF}\${{ needs.select.outputs.mode }}"`,
    ...MODE_JOBS.markdown,
    ...MODE_JOBS.full,
  ]);
  const jobs = Object.fromEntries(
    workflow
      .split(/^ {2}(?=\w+:$)/m)
      .slice(1)
      .map((block) => [
        block.slice(0, block.indexOf(":")),
        {
          when: /^ {4}if: (.+)$/m.exec(block)?.[1],
          runs: [...block.matchAll(/^ {6}- run: (.+)$/gm)].map(
            ([, command = ""]) => command,
          ),
        },
      ]),
  );

  expect(jobs.markdown).toEqual({
    when: "needs.select.outputs.mode == 'markdown'",
    runs: [
      "pnpm install --frozen-lockfile",
      "pnpm format:check",
      "pnpm links:check",
    ],
  });
  expect(jobs.verify).toEqual({
    when: "needs.select.outputs.mode == 'full'",
    runs: ["pnpm verify"],
  });
});

test.each(["failure", "cancelled", "skipped", "timed_out", "startup_failure"])(
  "fails when the exact-head verify run concluded %s",
  (conclusion) => {
    const verdict = judge([run({ conclusion })]);

    expect(verdict.result).toBe("failed");
    expect(verdict.reason).toBe(
      `verify run 10 concluded ${conclusion}: https://github.com/BraveHeart-tex/Bloom/actions/runs/10`,
    );
  },
);

test.each([
  ["failure", { "commit-metadata": { result: "failure" } }],
  ["cancelled", { "commit-metadata": { result: "cancelled" } }],
  ["skipped", { "commit-metadata": { result: "skipped" } }],
  ["missing", {}],
])(
  "fails when the metadata job result is %s, even with verify green",
  (result, needs) => {
    expect(judge([run()], 0, JSON.stringify(needs))).toEqual({
      result: "failed",
      reason: `the commit-metadata job result is ${result}`,
    });
  },
);

test("fails when the job results are not JSON", () => {
  expect(judge([run()], 0, "not json").result).toBe("failed");
});

test("waits while no exact-head verify run exists, then fails it as missing", () => {
  expect(judge([], MISSING_AFTER - 1)).toEqual({
    result: "pending",
    reason: `no verify run yet for ${head.sha}`,
  });
  expect(judge([], MISSING_AFTER)).toEqual({
    result: "failed",
    reason: `no pull_request verify run for ${head.sha} on feature in BraveHeart-tex/Bloom after 10 minutes`,
  });
});

test("waits while the exact-head verify run is in progress, then times out", () => {
  const inProgress = run({ status: "in_progress", conclusion: null });

  expect(judge([inProgress], TIMEOUT - 1).result).toBe("pending");
  expect(judge([inProgress], TIMEOUT)).toEqual({
    result: "failed",
    run: inProgress,
    reason: "verify run 10 did not finish in 40 minutes",
  });
});

test.each([
  ["head", { head_sha: "b".repeat(40) }],
  ["branch", { head_branch: "other" }],
  ["repository", { head_repository: { full_name: "fork/Bloom" } }],
  ["missing repository", { head_repository: null }],
  ["event", { event: "push" }],
])("ignores a green run for another %s", (_name, overrides) => {
  expect(judge([run({ id: 11, ...overrides })]).result).toBe("pending");
  expect(
    judge([run({ id: 11, ...overrides }), run({ conclusion: "failure" })])
      .result,
  ).toBe("failed");
});

test("judges the latest exact-head run, not an older green one", () => {
  const older = run({ id: 10 });
  const newer = run({ id: 12, conclusion: "cancelled" });

  expect(judge([older, newer]).run).toEqual(newer);
  expect(judge([newer, older]).result).toBe("failed");
});

const env = {
  NEEDS: passedMetadata,
  GITHUB_REPOSITORY: "BraveHeart-tex/Bloom",
  PR_HEAD: head.sha,
  PR_BRANCH: head.branch,
  PR_REPOSITORY: head.repository,
};

function clock() {
  let now = 0;
  const sleeps: number[] = [];
  return {
    sleeps,
    now: () => now,
    sleep: (ms: number) => {
      sleeps.push(ms);
      now += ms;
      return Promise.resolve();
    },
  };
}

test("polls verify runs for the exact head until the run finishes, then reads its jobs", async () => {
  const replies = [[run({ status: "queued", conclusion: null })], [run()]];
  const { runner, calls } = fakeRunner([
    [
      "gh api repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs",
      () => JSON.stringify({ workflow_runs: replies.shift() }),
    ],
    [
      "gh api repos/BraveHeart-tex/Bloom/actions/runs/10/jobs",
      JSON.stringify({ jobs: markdownJobs }),
    ],
  ]);
  const progress: string[] = [];
  const time = clock();

  const outcome = await runMergeCheck(env, {
    runner,
    clock: time,
    progress: (line) => progress.push(line),
  });

  expect(outcome).toEqual({
    status: 0,
    stdout: `Merge check passed: verify run 10 succeeded in markdown mode for ${head.sha}`,
  });
  expect(calls.map((call) => call.args)).toEqual([
    [
      "api",
      `repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs?event=pull_request&head_sha=${head.sha}&per_page=100`,
    ],
    [
      "api",
      `repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs?event=pull_request&head_sha=${head.sha}&per_page=100`,
    ],
    ["api", "repos/BraveHeart-tex/Bloom/actions/runs/10/jobs?per_page=100"],
  ]);
  expect(time.sleeps).toEqual([15_000]);
  expect(progress).toEqual([`verify run 10 is queued for ${head.sha}`]);
});

test("fails on metadata before asking GitHub for runs", async () => {
  const { runner, calls } = fakeRunner([]);

  const outcome = await runMergeCheck(
    {
      ...env,
      NEEDS: JSON.stringify({ "commit-metadata": { result: "failure" } }),
    },
    { runner, clock: clock(), progress: () => undefined },
  );

  expect(outcome).toEqual({
    status: 1,
    stderr: "Merge check failed: the commit-metadata job result is failure",
  });
  expect(calls).toEqual([]);
});

test.each(["GITHUB_REPOSITORY", "PR_HEAD", "PR_BRANCH", "PR_REPOSITORY"])(
  "refuses to run without %s",
  async (name) => {
    const { runner } = fakeRunner([]);

    const outcome = await runMergeCheck(
      { ...env, [name]: undefined },
      { runner, clock: clock(), progress: () => undefined },
    );

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("Expected GITHUB_REPOSITORY, PR_HEAD");
  },
);
