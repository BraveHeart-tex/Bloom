import { expect, test } from "vitest";
import {
  judgeMergeCheck,
  MISSING_AFTER,
  runMergeCheck,
  TIMEOUT,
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

const judge = (runs: VerifyRun[], elapsed = 0, needs = passedMetadata) =>
  judgeMergeCheck({ needs, runs, head, elapsed });

test("passes when metadata and the exact-head verify run both succeeded", () => {
  expect(judge([run()])).toEqual({
    result: "passed",
    run: run(),
    reason: `verify run 10 succeeded for ${head.sha}`,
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

test("polls verify runs for the exact head until the run finishes", async () => {
  const replies = [[run({ status: "queued", conclusion: null })], [run()]];
  const { runner, calls } = fakeRunner([
    [
      "gh api repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs",
      () => JSON.stringify({ workflow_runs: replies.shift() }),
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
    stdout: `Merge check passed: verify run 10 succeeded for ${head.sha}`,
  });
  expect(calls[0]?.args).toEqual([
    "api",
    `repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs?event=pull_request&head_sha=${head.sha}&per_page=100`,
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
