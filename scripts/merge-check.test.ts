import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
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
const nonBrowser = "Full verify (non-browser)";
const shards = [
  "Full verify (browser 1/3)",
  "Full verify (browser 2/3)",
  "Full verify (browser 3/3)",
];
const heavy = (conclusion = "success") => [
  job(nonBrowser, conclusion),
  ...shards.map((name) => job(name, conclusion)),
];
const fullJobs: VerifyJob[] = [
  job("Select verify mode"),
  job("Verify mode: full"),
  job("Markdown checks", "skipped"),
  ...heavy(),
  job("Full verify", "skipped"),
];
const markdownJobs: VerifyJob[] = [
  job("Select verify mode"),
  job("Verify mode: markdown"),
  job("Markdown checks"),
  ...heavy("skipped"),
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

test("passes a markdown run whose mode proof and Markdown checks succeeded and full jobs skipped", () => {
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

test.each<[string, VerifyJob[] | undefined, string]>([
  ["no job list", undefined, "has no job list"],
  [
    "no mode proof, only skipped heavy jobs",
    [job("Markdown checks", "skipped"), ...heavy("skipped")],
    "published 0 `Verify mode: ` jobs, not exactly one",
  ],
  [
    "two mode proofs",
    [...markdownJobs, job("Verify mode: full")],
    "published 2 `Verify mode: ` jobs, not exactly one",
  ],
  [
    "a skipped mode proof",
    [job("Verify mode: ", "skipped"), ...heavy("skipped")],
    "`Verify mode: ` concluded skipped",
  ],
  [
    "an empty mode",
    [job("Verify mode: "), ...heavy()],
    'selected unknown mode ""',
  ],
  [
    "an unknown mode",
    [job("Verify mode: quick"), ...heavy()],
    'selected unknown mode "quick"',
  ],
  [
    "markdown mode with Markdown checks skipped",
    [job("Verify mode: markdown"), job("Markdown checks", "skipped")],
    "in markdown mode: Markdown checks concluded skipped",
  ],
  [
    "markdown mode with Markdown checks missing",
    [job("Verify mode: markdown"), ...heavy("skipped")],
    "in markdown mode: Markdown checks is missing",
  ],
  ...[nonBrowser, ...shards].flatMap((name) => [
    ...["success", "failure", "cancelled"].map(
      (conclusion): [string, VerifyJob[], string] => [
        `markdown mode with ${name} also run: ${conclusion}`,
        [
          job("Verify mode: markdown"),
          job("Markdown checks"),
          job(name, conclusion),
        ],
        `in markdown mode: full-mode job ${name} concluded ${conclusion}, not skipped`,
      ],
    ),
    ...["skipped", "cancelled", "failure"].map(
      (conclusion): [string, VerifyJob[], string] => [
        `full mode with ${name} ${conclusion}`,
        [
          job("Verify mode: full"),
          ...heavy().filter((other) => other.name !== name),
          job(name, conclusion),
        ],
        `in full mode: ${name} concluded ${conclusion}`,
      ],
    ),
    [
      `full mode with ${name} missing`,
      [
        job("Verify mode: full"),
        ...heavy().filter((other) => other.name !== name),
        job("Full verify"),
      ],
      `in full mode: ${name} is missing`,
    ] satisfies [string, VerifyJob[], string],
  ]),
  [
    "full mode with Markdown checks also run",
    [job("Verify mode: full"), ...heavy(), job("Markdown checks")],
    "in full mode: markdown-mode job Markdown checks concluded success, not skipped",
  ],
])("fails a green run with %s", (_name, jobs, reason) => {
  expect(judgeJobs(jobs)).toEqual({
    result: "failed",
    run: run(),
    reason: `verify run 10 ${reason}: ${url}`,
  });
});

describe("the verify workflow", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  );
  const anchors = new Map<string, string>();
  const label = (step: string) => {
    const [, sigil, anchor = ""] = /^([&*])(\w+)$/m.exec(step) ?? [];
    if (sigil === "*") return anchors.get(anchor) ?? `unknown *${anchor}`;
    const [, key, value = ""] =
      /^ *(name|run|uses): (.+)$/m.exec(step.replace(/^id: .+\n/, "")) ?? [];
    const text = key === "uses" ? value.replace(/@.*/, "") : value;
    if (sigil === "&") anchors.set(anchor, text);
    return text;
  };
  const jobs = Object.fromEntries(
    (workflow.split(/^jobs:$/m)[1] ?? "")
      .split(/^ {2}(?=\w+:$)/m)
      .slice(1)
      .map((block) => [
        block.slice(0, block.indexOf(":")),
        {
          name: /^ {4}name: (.+)$/m.exec(block)?.[1],
          needs: /^ {4}needs: (.+)$/m.exec(block)?.[1],
          when: /^ {4}if: (.+)$/m.exec(block)?.[1],
          hash: block.includes("\n      artifact-hash: "),
          steps: block
            .split(/^ {6}- /m)
            .slice(1)
            .map(label),
        },
      ]),
  );
  const setup = ["actions/checkout", "actions/setup-node", "Install pnpm"];
  const lint = [
    "Install zizmor",
    "zizmor fails on the template injection fixture",
    "Lint workflows with zizmor",
  ];
  const jq = "Install jq";
  const webkit = ["pnpm install --frozen-lockfile"];

  const median = readFileSync(
    new URL("../.github/workflows/browser-median.yml", import.meta.url),
    "utf8",
  );
  const browserJobs = ["verify", "browser_1", "browser_2", "browser_3"];
  const blocks = browserJobs.map(
    (job) => workflow.split(`\n  ${job}:\n`)[1]?.split(/\n {2}\w+:\n/)[0] ?? "",
  );
  const image = (text: string) => /image: (.+)/.exec(text)?.[1];

  test("runs every WebKit job in the same digest-pinned container as the median job", () => {
    expect(image(median)).toMatch(
      /^mcr\.microsoft\.com\/playwright:v[\d.]+-noble@sha256:[a-f0-9]{64}$/,
    );
    for (const block of [...blocks, median]) {
      expect(image(block)).toBe(image(median));
      expect(block).toContain("options: --user 1001");
      expect(block).toContain("runs-on: ubuntu-24.04");
    }
    expect(workflow).toContain("shell: bash");
    expect(median).toContain("shell: bash");
    expect(
      workflow.split("\n  non_browser:\n")[1]?.split(/\n {2}\w+:\n/)[0],
    ).not.toContain("container:");
  });

  test("keeps every container tag on the workspace's pinned Playwright version", () => {
    const workspace = readFileSync(
      new URL("../pnpm-workspace.yaml", import.meta.url),
      "utf8",
    );
    const version = /"@playwright\/test": ([\d.]+)/.exec(workspace)?.[1];
    expect(version).toBeDefined();
    for (const block of [...blocks, median])
      expect(image(block)?.split(":v")[1]?.split("-noble@")[0]).toBe(version);
  });

  test("no workflow installs system packages with apt", () => {
    for (const file of readdirSync(
      new URL("../.github/workflows", import.meta.url),
    )) {
      const text = readFileSync(
        new URL(`../.github/workflows/${file}`, import.meta.url),
        "utf8",
      );
      expect(text, file).not.toMatch(
        /\bapt(?:-get)?\s|playwright install-deps(?! --dry-run)/,
      );
    }
  });

  test("publishes the names Merge check and main's readers require", () => {
    expect(Object.values(jobs).map(({ name }) => name)).toEqual([
      "Select verify mode",
      `"${MODE_PROOF}\${{ needs.select.outputs.mode }}"`,
      ...MODE_JOBS.markdown,
      "Full verify",
      ...MODE_JOBS.full,
    ]);
  });

  test("runs only the Markdown steps in Markdown mode", () => {
    expect(jobs.markdown).toMatchObject({
      when: "needs.select.outputs.mode == 'markdown'",
      steps: [
        ...setup,
        "pnpm install --frozen-lockfile",
        "pnpm format:check",
        "pnpm links:check",
      ],
    });
  });

  test("runs PR non-browser checks alongside the three browser shards shared with main", () => {
    const pullRequest = {
      needs: "select",
      when: "needs.select.outputs.mode == 'full' && github.event_name == 'pull_request'",
      hash: false,
    };

    expect(jobs.non_browser).toEqual({
      ...pullRequest,
      name: nonBrowser,
      steps: [...setup, ...lint, jq, "pnpm verify --job non-browser"],
    });
    expect([jobs.browser_1, jobs.browser_2, jobs.browser_3]).toEqual(
      shards.map((name, index) => ({
        ...pullRequest,
        when: "needs.select.outputs.mode == 'full'",
        name,
        steps: [
          ...setup,
          ...webkit,
          `pnpm verify --job browser-${String(index + 1)}`,
        ],
      })),
    );
  });

  test("main gates its non-browser verification and artifact hash on every browser shard", () => {
    expect(jobs.verify).toEqual({
      name: "Full verify",
      needs: "[select, browser_1, browser_2, browser_3]",
      when: "${{ !cancelled() && needs.select.outputs.mode == 'full' && github.event_name != 'pull_request' }}",
      hash: true,
      steps: [
        "Confirm browser shards passed",
        ...setup,
        ...lint,
        jq,
        ...webkit,
        "pnpm verify --job non-browser",
        "Repeat the frame readiness regression 20 times",
        "Record the deploy artifact's hash",
        "actions/upload-artifact",
      ],
    });
    expect(workflow).toContain(
      "value: ${{ jobs.verify.outputs.artifact-hash }}",
    );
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
