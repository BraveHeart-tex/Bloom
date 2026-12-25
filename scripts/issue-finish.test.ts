import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { finishIssue } from "./issue-finish.ts";
import { MAIN_VERIFY } from "./lib/project.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const sha = "0123456789abcdef0123456789abcdef01234567";
const runUrl = "https://github.com/BraveHeart-tex/Bloom/actions/runs/9001";
const jobUrl = `${runUrl}/job/7`;
const issueUrl = "https://github.com/BraveHeart-tex/Bloom/issues/76";
const today = new Date(2026, 11, 21);

const body = [
  "## Agent Brief",
  "",
  "**Acceptance criteria:**",
  "- [ ] first criterion",
  "- [x] second criterion",
  "",
  "**Out of scope:**",
  "- [ ] not a criterion",
].join("\n");

const template = [
  "- Title: closeout recipe",
  "- Who: coding agent",
  "- Covers: every acceptance criterion",
  "- Steps: pnpm verify",
  "- Expected: verify passes",
  "- Observed: verify passed",
  "- Result: pass",
].join("\n");

interface Comment {
  url: string;
  body: string;
}

const deployRun = (status: string) => ({
  databaseId: 9001,
  status,
  url: runUrl,
});
const verifyJob = (status: string, conclusion: string) => ({
  name: "verify / Full verify",
  status,
  conclusion,
  url: jobUrl,
});
const deployJob = (conclusion: string) => ({
  name: "Deploy to bloom-dev",
  status: "completed",
  conclusion,
  url: `${runUrl}/job/8`,
});

function github(
  overrides: {
    number?: number;
    state?: string;
    body?: string;
    comments?: Comment[];
    onMain?: boolean;
    runs?: object[];
    jobs?: object[];
    fail?: string;
  } = {},
) {
  const number = overrides.number ?? 76;
  const issue = {
    number,
    url: `https://github.com/BraveHeart-tex/Bloom/issues/${String(number)}`,
    state: overrides.state ?? "OPEN",
    stateReason: overrides.state === "CLOSED" ? "COMPLETED" : null,
    body: overrides.body ?? body,
    comments: overrides.comments ?? [],
  };
  const runs = overrides.runs ?? [deployRun("completed")];
  const jobs = overrides.jobs ?? [verifyJob("completed", "success")];
  const failing = (step: string) =>
    overrides.fail === step
      ? new Error(`gh ${step} failed: HTTP 502`)
      : undefined;
  const fake = fakeRunner([
    ["gh issue view", () => JSON.stringify(issue)],
    ["git rev-parse --verify", `${sha}\n`],
    ["git fetch origin main", ""],
    [
      "git merge-base --is-ancestor",
      overrides.onMain === false
        ? new Error("git merge-base --is-ancestor failed: ")
        : "",
    ],
    ["gh run list", JSON.stringify(runs)],
    ["gh run view 9001", JSON.stringify({ jobs })],
    [
      "gh issue edit",
      (call) => {
        const error = failing("edit");
        if (error) throw error;
        issue.body = call.input ?? "";
        return "";
      },
    ],
    [
      "gh issue comment",
      (call) => {
        const error = failing("comment");
        if (error) throw error;
        const url = `${issue.url}#issuecomment-${String(issue.comments.length + 1)}`;
        issue.comments.push({ url, body: call.input ?? "" });
        return `${url}\n`;
      },
    ],
    [
      "gh issue close",
      () => {
        const error = failing("close");
        if (error) throw error;
        issue.state = "CLOSED";
        issue.stateReason = "COMPLETED";
        return "";
      },
    ],
  ]);
  return { ...fake, issue };
}

const readFile = () => template;
const run = (args: string[], fake: ReturnType<typeof github>) =>
  finishIssue(args, { runner: fake.runner, readFile, today: () => today });

const writes = (fake: ReturnType<typeof github>) =>
  fake.calls.filter((call) => /^gh issue (edit|comment|close)/.test(call.line));

test.each([
  ["a closed issue", { state: "CLOSED" }, "#76 is closed."],
  [
    "the maintenance issue",
    { number: 84 },
    "#84 is the pinned maintenance issue and is never closed.",
  ],
  [
    "an issue with no criteria boxes",
    { body: "**Acceptance criteria:**\nnone yet" },
    "#76 has no Acceptance criteria boxes.",
  ],
  [
    "a commit not on origin/main",
    { onMain: false },
    `Commit ${sha} is not on origin/main: push it to main first.`,
  ],
  [
    "a commit with no verify run",
    { runs: [] },
    `No verify run on main for ${sha}: wait for CI to start, then re-run.`,
  ],
  [
    "a failed verify job",
    { jobs: [verifyJob("completed", "failure"), deployJob("skipped")] },
    `The verify run for ${sha} ended failure: ${jobUrl}. Fix main first.`,
  ],
  [
    "a verify job still in progress",
    {
      runs: [deployRun("in_progress")],
      jobs: [verifyJob("in_progress", "")],
    },
    `The verify run for ${sha} is still in_progress: ${jobUrl}. Re-run when it is green.`,
  ],
  [
    "a run that has not reached its verify job",
    { runs: [deployRun("queued")], jobs: [] },
    `The verify run for ${sha} is still queued: ${runUrl}. Re-run when it is green.`,
  ],
  [
    "a finished run with no verify job",
    { jobs: [deployJob("success")] },
    `The verify run for ${sha} ended without a verify job: ${runUrl}. Fix main first.`,
  ],
])("refuses %s and writes nothing", (_, overrides, message) => {
  const fake = github(overrides);
  const ref = "number" in overrides ? String(overrides.number) : "76";

  const outcome = run([ref, "--evidence", "entry.md"], fake);

  expect(outcome).toEqual({ status: 1, stderr: `Not finishing: ${message}` });
  expect(writes(fake)).toEqual([]);
});

test("refuses an evidence file the entry builder rejects, writing nothing", () => {
  const fake = github();

  const outcome = finishIssue(["76", "--evidence", "entry.md"], {
    runner: fake.runner,
    readFile: () => template.replace("- Result: pass", "- Result: maybe"),
    today: () => today,
  });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("Result must be one of pass, fail, blocked");
  expect(writes(fake)).toEqual([]);
});

test("asks for exactly one of --evidence and --existing-evidence", () => {
  const fake = github();

  const outcome = run(["76"], fake);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("Usage: pnpm issue:finish");
  expect(fake.calls).toEqual([]);
});

test("ticks the criteria, posts one entry naming the commit and CI run, and closes the issue", () => {
  const fake = github();

  const outcome = run(["76", "--evidence", "entry.md"], fake);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    issue: issueUrl,
    commit: sha,
    ci: jobUrl,
    criteria: 2,
    comment: `${issueUrl}#issuecomment-1`,
    state: "CLOSED",
  });
  expect(fake.issue.body).toBe(
    body.replace("- [ ] first criterion", "- [x] first criterion"),
  );
  expect(fake.issue.body).toContain("- [ ] not a criterion");
  expect(fake.issue.comments).toHaveLength(1);
  expect(fake.issue.comments[0]?.body).toBe(
    [
      "## Evidence: acceptance - closeout recipe",
      "",
      "- Date: 2026-12-21",
      "- Who: coding agent",
      `- Environment: CI; commit ${sha}`,
      "- Covers: every acceptance criterion",
      "- Steps: pnpm verify",
      "- Expected: verify passes",
      "- Observed: verify passed",
      "- Result: pass",
      `- Artifacts: verify run ${jobUrl}`,
      "",
      `<!-- issue:finish ${sha} -->`,
      "",
    ].join("\n"),
  );
  expect(fake.issue.state).toBe("CLOSED");
  expect(
    fake.calls.find((call) => call.line.startsWith("gh run list"))?.line,
  ).toContain(
    `--workflow deploy.yml --branch main --event push --commit ${sha}`,
  );
});

test.each([
  ["failed", [deployRun("completed")], [deployJob("failure")]],
  ["is still running", [deployRun("in_progress")], []],
])(
  "finishes on a green verify job when the deploy %s",
  (_, runs, otherJobs) => {
    const fake = github({
      runs,
      jobs: [verifyJob("completed", "success"), ...otherJobs],
    });

    const outcome = run(["76", "--evidence", "entry.md"], fake);

    expect(outcome.status).toBe(0);
    expect(JSON.parse(outcome.stdout ?? "")).toMatchObject({ ci: jobUrl });
  },
);

test("reads the job that deploy.yml's call of verify.yml creates on every push, which no other push cancels", () => {
  const workflow = (name: string) =>
    readFileSync(
      new URL(`../.github/workflows/${name}`, import.meta.url),
      "utf8",
    );
  const [caller, job = ""] = MAIN_VERIFY.job.split(" / ");
  const call = workflow(MAIN_VERIFY.workflow)
    .split(/^ {2}(?=\w+:$)/m)
    .find((block) => block.startsWith(`${caller ?? ""}:`));

  expect(call).toContain("uses: $/.github/workflows/verify.yml");
  expect(/^ {4}if: (.+)$/m.exec(call ?? "")?.[1]).toBe("${{ !cancelled() }}");
  expect(call).not.toMatch(/^ {4}name:/m);
  expect(call).not.toMatch(/^ {4}concurrency:/m);
  expect(workflow("verify.yml")).toContain(`    name: ${job}\n`);
  expect(workflow("verify.yml")).not.toMatch(/^ {2}push:/m);
});

test("checks an explicit --commit instead of HEAD", () => {
  const fake = github();

  run(["76", "--evidence", "entry.md", "--commit", "0123abc"], fake);

  expect(
    fake.calls.find((call) => call.line.startsWith("git rev-parse"))?.args,
  ).toEqual(["rev-parse", "--verify", "0123abc^{commit}"]);
});

test("a replay after a failed close adds no duplicate comment, then closes", () => {
  const fake = github({ fail: "close" });

  const first = run(["76", "--evidence", "entry.md"], fake);

  expect(first.status).toBe(1);
  expect(first.stderr).toBe(
    [
      `Stopped at "close as completed" for ${issueUrl}: gh close failed: HTTP 502`,
      "Verified writes: tick criteria, post evidence.",
      "Remaining steps: close as completed.",
    ].join("\n"),
  );

  const replay = github({
    body: fake.issue.body,
    comments: fake.issue.comments,
  });
  const second = run(["76", "--evidence", "entry.md"], replay);

  expect(second.status).toBe(0);
  expect(replay.issue.comments).toHaveLength(1);
  expect(
    replay.calls.some((call) => call.line.startsWith("gh issue edit")),
  ).toBe(false);
  expect(replay.issue.state).toBe("CLOSED");
});

test("reports a failed first write with no verified steps", () => {
  const fake = github({ fail: "edit" });

  const outcome = run(["76", "--evidence", "entry.md"], fake);

  expect(outcome.stderr).toBe(
    [
      `Stopped at "tick criteria" for ${issueUrl}: gh edit failed: HTTP 502`,
      "Verified writes: none.",
      "Remaining steps: tick criteria, post evidence, close as completed.",
    ].join("\n"),
  );
  expect(fake.issue.state).toBe("OPEN");
});

test("--existing-evidence reuses a comment on the issue and skips the commit and CI checks", () => {
  const existing = `${issueUrl}#issuecomment-7`;
  const fake = github({
    comments: [{ url: existing, body: "Design approved." }],
  });

  const outcome = run(["76", "--existing-evidence", existing], fake);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toMatchObject({
    comment: existing,
    commit: null,
    ci: null,
  });
  expect(fake.issue.comments).toHaveLength(1);
  expect(fake.calls.some((call) => /^(git|gh run)/.test(call.line))).toBe(
    false,
  );
});

test("refuses --existing-evidence that is not a comment on the issue", () => {
  const fake = github();
  const other =
    "https://github.com/BraveHeart-tex/Bloom/issues/70#issuecomment-3";

  const outcome = run(["76", "--existing-evidence", other], fake);

  expect(outcome).toEqual({
    status: 1,
    stderr: `Not finishing: ${other} is not a comment on #76.`,
  });
  expect(writes(fake)).toEqual([]);
});
