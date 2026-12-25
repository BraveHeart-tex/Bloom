import { expect, test } from "vitest";
import { closeoutPr } from "./closeout-pr.ts";
import { TIMEOUT } from "./merge-check.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const merged = "0123456789abcdef0123456789abcdef01234567";
const head = "a".repeat(40);
const prUrl = "https://github.com/BraveHeart-tex/Bloom/pull/101";
const issueUrl = "https://github.com/BraveHeart-tex/Bloom/issues/76";
const runUrl = "https://github.com/BraveHeart-tex/Bloom/actions/runs/9001";
const evidenceUrl = `${issueUrl}#issuecomment-3`;
const today = new Date(2026, 11, 22);

const issueBody = [
  "## Acceptance criteria",
  "- [ ] first criterion",
  "- [x] second criterion",
  "",
  "## Escalate when",
  "- [ ] not a criterion",
].join("\n");

const prBody = (
  lines = [
    "Complete Bloom issue: #76",
    "",
    "Adds closeout.",
    "",
    "## Evidence",
    "",
    `Head commit: ${head}`,
    `- Acceptance: [entry](${evidenceUrl})`,
  ],
) => lines.join("\n");

interface Comment {
  url: string;
  body: string;
}

function github(
  overrides: {
    body?: string;
    merged?: boolean;
    base?: string;
    number?: number;
    state?: string;
    stateReason?: string | null;
    issueBody?: string;
    comments?: Comment[];
    runs?: object[] | (() => object[]);
    commitPulls?: object[];
    fail?: string;
  } = {},
) {
  const number = overrides.number ?? 76;
  const pr = {
    number: 101,
    html_url: prUrl,
    merged: overrides.merged ?? true,
    merge_commit_sha: merged,
    base: { ref: overrides.base ?? "main" },
    head: {
      sha: head,
      ref: "ci/issue-76-closeout",
      repo: { full_name: "BraveHeart-tex/Bloom" },
    },
    body: overrides.body ?? prBody(),
  };
  const issue = {
    number,
    url: `https://github.com/BraveHeart-tex/Bloom/issues/${String(number)}`,
    state: overrides.state ?? "OPEN",
    stateReason: overrides.stateReason ?? null,
    body: overrides.issueBody ?? issueBody,
    comments: overrides.comments ?? [],
  };
  const verifyRun = (id: number, conclusion: string, sha = head) => ({
    id,
    head_sha: sha,
    head_branch: pr.head.ref,
    head_repository: { full_name: "BraveHeart-tex/Bloom" },
    event: "pull_request",
    status: "completed",
    conclusion,
    html_url: `https://github.com/BraveHeart-tex/Bloom/actions/runs/${String(id)}`,
  });
  const runs = overrides.runs ?? [
    verifyRun(8000, "cancelled"),
    verifyRun(9001, "success"),
    verifyRun(9500, "success", "b".repeat(40)),
  ];
  const failing = (step: string) => {
    if (overrides.fail === step) throw new Error(`gh ${step} failed: HTTP 502`);
  };
  const fake = fakeRunner([
    ["gh api repos/BraveHeart-tex/Bloom/pulls/101", JSON.stringify(pr)],
    [
      `gh api repos/BraveHeart-tex/Bloom/commits/${merged}/pulls`,
      JSON.stringify(
        overrides.commitPulls ?? [
          {
            number: 101,
            merged_at: "2026-12-22T10:00:00Z",
            merge_commit_sha: merged,
          },
        ],
      ),
    ],
    [
      "gh api repos/BraveHeart-tex/Bloom/actions/workflows/verify.yml/runs",
      () =>
        JSON.stringify({
          workflow_runs: typeof runs === "function" ? runs() : runs,
        }),
    ],
    ["gh issue view", () => JSON.stringify(issue)],
    [
      "gh issue edit",
      (call) => {
        failing("edit");
        issue.body = call.input ?? "";
        return "";
      },
    ],
    [
      "gh issue comment",
      (call) => {
        failing("comment");
        const url = `${issue.url}#issuecomment-${String(issue.comments.length + 10)}`;
        issue.comments.push({ url, body: call.input ?? "" });
        return `${url}\n`;
      },
    ],
    [
      "gh issue close",
      () => {
        failing("close");
        issue.state = "CLOSED";
        issue.stateReason = "COMPLETED";
        return "";
      },
    ],
  ]);
  return { ...fake, issue, verifyRun };
}

function fakeClock() {
  let now = 0;
  return {
    now: () => now,
    sleep: (ms: number) => {
      now += ms;
      return Promise.resolve();
    },
  };
}

const run = (
  fake: ReturnType<typeof github>,
  args = ["101"],
  clock = fakeClock(),
) => closeoutPr(args, { runner: fake.runner, clock, today: () => today });

const writes = (fake: ReturnType<typeof github>) =>
  fake.calls.filter((call) => /^gh issue (edit|comment|close)/.test(call.line));

test("ticks the criteria, posts one entry naming the merged commit and exact-head verify run, and closes the issue", async () => {
  const fake = github();

  const outcome = await run(fake);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    pr: prUrl,
    issue: issueUrl,
    commit: merged,
    verify: runUrl,
    criteria: 2,
    comment: `${issueUrl}#issuecomment-10`,
    state: "CLOSED",
  });
  expect(fake.issue.body).toBe(
    issueBody.replace("- [ ] first criterion", "- [x] first criterion"),
  );
  expect(fake.issue.body).toContain("- [ ] not a criterion");
  expect(fake.issue.comments).toHaveLength(1);
  expect(fake.issue.comments[0]?.body).toBe(
    [
      "## Evidence: acceptance - closeout of PR #101",
      "",
      "- Date: 2026-12-22",
      "- Who: closeout workflow",
      `- Environment: CI; commit ${merged}`,
      "- Covers: every acceptance criterion of #76",
      `- Steps: Merge check accepted verify run ${runUrl} on the PR's exact head ${head}; the merge queue squash-merged ${prUrl} into main as ${merged}`,
      "- Expected: a green exact-head verify run and a merge into main",
      `- Observed: verify run 9001 concluded success; merged as ${merged}`,
      "- Result: pass",
      `- Artifacts: verify run ${runUrl}; PR ${prUrl}; PR evidence ${evidenceUrl}`,
      "",
      `<!-- issue:finish ${merged} -->`,
      "",
    ].join("\n"),
  );
  expect(fake.issue.state).toBe("CLOSED");
  expect(
    fake.calls.find((call) => call.line.includes("verify.yml/runs"))?.line,
  ).toContain(`event=pull_request&head_sha=${head}`);
});

test.each([
  ["no declaration", { body: "Housekeeping.\n\n## Evidence\n\nnone" }],
  ["an unmerged PR", { merged: false }],
  ["a PR merged into another branch", { base: "release" }],
])("skips %s and writes nothing", async (_, overrides) => {
  const fake = github(overrides);

  const outcome = await run(fake);

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toMatch(/^Skipped: PR #101 /);
  expect(fake.calls.some((call) => call.line.startsWith("gh issue"))).toBe(
    false,
  );
});

test.each([
  [
    "two declarations",
    {
      body: prBody([
        "Complete Bloom issue: #76",
        "Complete Bloom issue: #77",
        "## Evidence",
        evidenceUrl,
      ]),
    },
    "PR #101: Expected exactly one `Complete Bloom issue: #<n>` line, found 2.",
  ],
  [
    "a malformed declaration",
    {
      body: prBody(["complete bloom issue 76", "## Evidence", evidenceUrl]),
    },
    "PR #101: Expected exactly one `Complete Bloom issue: #<n>` line, found 0.",
  ],
  [
    "no Evidence section",
    { body: prBody(["Complete Bloom issue: #76", "", "Adds closeout."]) },
    "PR #101 has no ## Evidence section.",
  ],
  [
    "an empty Evidence section",
    {
      body: prBody([
        "Complete Bloom issue: #76",
        "## Evidence",
        "",
        "## Notes",
      ]),
    },
    "PR #101 has an empty ## Evidence section.",
  ],
  [
    "no successful exact-head verify run",
    { runs: [] },
    `PR #101 has no pull_request verify run for its head ${head}.`,
  ],
  [
    "a failed exact-head verify run",
    {
      runs: [
        {
          id: 9001,
          head_sha: head,
          head_branch: "ci/issue-76-closeout",
          head_repository: { full_name: "BraveHeart-tex/Bloom" },
          event: "pull_request",
          status: "completed",
          conclusion: "failure",
          html_url: runUrl,
        },
      ],
    },
    `PR #101's exact-head verify run concluded failure: ${runUrl}.`,
  ],
  [
    "the maintenance issue",
    {
      number: 84,
      body: prBody(["Complete Bloom issue: #84", "## Evidence", evidenceUrl]),
    },
    "Not finishing: #84 is the pinned maintenance issue and is never closed.",
  ],
  [
    "an issue closed without this merge's closeout",
    { state: "CLOSED", stateReason: "NOT_PLANNED" },
    `Not finishing: #76 is closed without the closeout of ${merged}.`,
  ],
])("fails on %s and closes nothing", async (_, overrides, message) => {
  const fake = github(overrides);

  const outcome = await run(fake);

  expect(outcome).toEqual({ status: 1, stderr: message });
  expect(writes(fake)).toEqual([]);
});

const rerunning = {
  id: 9001,
  head_sha: head,
  head_branch: "ci/issue-76-closeout",
  head_repository: { full_name: "BraveHeart-tex/Bloom" },
  event: "pull_request",
  status: "in_progress",
  conclusion: null as string | null,
  html_url: runUrl,
};
const finished = (conclusion: string) => ({
  ...rerunning,
  status: "completed",
  conclusion,
});

test("waits for a verify run being rerun at the merge, then closes the issue", async () => {
  const replies = [[rerunning], [rerunning], [finished("success")]];
  const fake = github({ runs: () => replies.shift() ?? [] });

  const outcome = await run(fake);

  expect(outcome.status).toBe(0);
  expect(replies).toEqual([]);
  expect(fake.issue.state).toBe("CLOSED");
});

test("fails without closing when the awaited verify run fails", async () => {
  const replies = [[rerunning], [finished("failure")]];
  const fake = github({ runs: () => replies.shift() ?? [] });

  const outcome = await run(fake);

  expect(outcome).toEqual({
    status: 1,
    stderr: `PR #101's exact-head verify run concluded failure: ${runUrl}.`,
  });
  expect(writes(fake)).toEqual([]);
});

test("stops waiting at the limit and closes nothing", async () => {
  const clock = fakeClock();
  const fake = github({ runs: [rerunning] });

  const outcome = await run(fake, ["101"], clock);

  expect(outcome).toEqual({
    status: 1,
    stderr: `PR #101's exact-head verify run did not finish in 40 minutes: ${runUrl}.`,
  });
  expect(clock.now()).toBe(TIMEOUT);
  expect(writes(fake)).toEqual([]);
});

test("refuses a PR number that is not a positive integer", async () => {
  const fake = github();

  const outcome = await run(fake, ["101; rm -rf /"]);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("Usage: pnpm closeout:pr <pr>");
  expect(fake.calls).toEqual([]);
});

test("--commit closes out the PR that merged as that commit", async () => {
  const fake = github();

  const outcome = await run(fake, ["--commit", merged]);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toMatchObject({
    pr: prUrl,
    commit: merged,
    state: "CLOSED",
  });
  expect(fake.issue.state).toBe("CLOSED");
});

test("--commit skips a commit that no PR merged and writes nothing", async () => {
  const fake = github({
    commitPulls: [
      { number: 101, merged_at: null, merge_commit_sha: merged },
      { number: 99, merged_at: "2026-12-20T10:00:00Z", merge_commit_sha: head },
    ],
  });

  const outcome = await run(fake, ["--commit", merged]);

  expect(outcome).toMatchObject({
    status: 0,
    stdout: `Skipped: no PR merged as ${merged}.`,
  });
  expect(fake.calls.map((call) => call.line)).toEqual([
    `gh api repos/BraveHeart-tex/Bloom/commits/${merged}/pulls`,
  ]);
});

test("--commit refuses anything but a full commit SHA", async () => {
  const fake = github();

  for (const args of [
    ["--commit"],
    ["--commit", "abc123"],
    ["--commit", merged, "x"],
  ]) {
    const outcome = await run(fake, args);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("pnpm closeout:pr --commit <sha>");
  }
  expect(fake.calls).toEqual([]);
});

test("a replay after a failed close adds no duplicate comment, then closes", async () => {
  const fake = github({ fail: "close" });

  const first = await run(fake);

  expect(first).toEqual({
    status: 1,
    stderr: [
      `Stopped at "close as completed" for ${issueUrl}: gh close failed: HTTP 502`,
      "Verified writes: tick criteria, post evidence.",
      "Remaining steps: close as completed.",
    ].join("\n"),
  });

  const replay = github({
    issueBody: fake.issue.body,
    comments: fake.issue.comments,
  });
  const second = await run(replay);

  expect(second.status).toBe(0);
  expect(replay.issue.comments).toHaveLength(1);
  expect(writes(replay).map((call) => call.args[1])).toEqual(["close"]);
  expect(replay.issue.state).toBe("CLOSED");
});

test("a rerun after a completed closeout writes nothing and reports the same state", async () => {
  const fake = github();
  await run(fake);
  const rerun = github({
    issueBody: fake.issue.body,
    comments: fake.issue.comments,
    state: "CLOSED",
    stateReason: "COMPLETED",
  });

  const outcome = await run(rerun);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toMatchObject({
    comment: `${issueUrl}#issuecomment-10`,
    state: "CLOSED",
  });
  expect(writes(rerun)).toEqual([]);
});
