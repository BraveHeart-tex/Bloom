import { expect, test } from "vitest";
import { type Clock, waitPr } from "./pr-wait.ts";
import { type FakeProcess, fakeRunner } from "./test-support/fake-runner.ts";

const head = "a".repeat(40);
const older = "b".repeat(40);
const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";

function fakeClock(): Clock & { elapsed(): number } {
  let now = 0;
  return {
    now: () => now,
    elapsed: () => now,
    sleep: (ms, signal) =>
      new Promise((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        signal.addEventListener(
          "abort",
          () => {
            resolve();
          },
          { once: true },
        );
        setImmediate(() => {
          if (!signal.aborted) now += ms;
          resolve();
        });
      }),
  };
}

function suite(
  conclusion: string | null,
  { name = "Merge check", jobId = 42, startedAt = "2026-01-01T00:00:01Z" } = {},
) {
  return {
    status: conclusion ? "COMPLETED" : "IN_PROGRESS",
    workflowRun: { databaseId: 1 },
    checkRuns: {
      nodes: [
        {
          name,
          status: conclusion ? "COMPLETED" : "IN_PROGRESS",
          conclusion,
          startedAt,
          databaseId: jobId,
          detailsUrl: `https://github.com/BraveHeart-tex/Bloom/actions/runs/1/job/${String(jobId)}`,
          isRequired: true,
        },
      ],
    },
  };
}
const neverReportingAppSuite = {
  status: "QUEUED",
  workflowRun: null,
  checkRuns: { nodes: [] },
};

function pr(
  suites: object[],
  {
    oid = head,
    ...overrides
  }: { oid?: string; mergeable?: string; state?: string } = {},
) {
  return JSON.stringify({
    data: {
      repository: {
        pullRequest: {
          state: "OPEN",
          mergeable: "MERGEABLE",
          mergeStateStatus: "BLOCKED",
          baseRef: {
            branchProtectionRule: {
              requiredStatusCheckContexts: ["Merge check"],
            },
          },
          commits: {
            nodes: [
              {
                commit: {
                  oid,
                  status: null,
                  checkSuites: { nodes: [neverReportingAppSuite, ...suites] },
                },
              },
            ],
          },
          ...overrides,
        },
      },
    },
  });
}

async function wait(
  states: string[],
  {
    onRead,
    timeoutSeconds = 3600,
    extra = [],
  }: {
    onRead?: (read: number, listeners: FakeProcess[]) => void;
    timeoutSeconds?: number;
    extra?: [string, string | Error][];
  } = {},
) {
  const clock = fakeClock();
  const progress: string[] = [];
  let reads = 0;
  const fake = fakeRunner([
    ["git rev-parse HEAD", `${head}\n`],
    ["gh pr view 7 --json url --jq .url", `${url}\n`],
    ...extra,
    [
      "pullRequest(number:$number)",
      () => {
        onRead?.(reads, fake.started);
        return states[Math.min(reads++, states.length - 1)] ?? "";
      },
    ],
  ]);
  const outcome = await waitPr(
    { selector: "7", timeoutSeconds },
    { runner: fake.runner, clock, progress: (line) => progress.push(line) },
  );
  return {
    outcome,
    json: JSON.parse(outcome.stdout ?? "null") as Record<string, unknown>,
    progress,
    clock,
    ...fake,
  };
}

test("passes once every required check on the local HEAD succeeds", async () => {
  const { outcome, json, started } = await wait([
    pr([suite(null)]),
    pr([suite("SUCCESS")]),
  ]);

  expect(outcome.status).toBe(0);
  expect(json).toEqual({ result: "passed", url, head, mergeState: "BLOCKED" });
  expect(started[0]?.args).toEqual([
    ...["event", "listen", "--resource", url, "--event"],
    [
      "com.github.pull_request.check_suite.status.changed.v1",
      "com.github.pull_request.head.changed.v1",
      "com.github.pull_request.state.changed.v1",
      "com.github.pull_request.merge_conflict.v1",
    ].join(","),
    ...["--follow", "--timeout", "3605"],
  ]);
  expect(started[0]?.killed).toBe(true);
});

test("fails with each failing check and a report of why its job failed", async () => {
  const log = [
    "verify\tRun pnpm verify\t2026-01-01T00:00:00.0000000Z $ vitest run",
    "verify\tRun pnpm verify\t2026-01-01T00:00:01.0000000Z  FAIL  |tooling| scripts/example.test.ts > adds",
    "verify\tRun pnpm verify\t2026-01-01T00:00:01.0000000Z Error: expected 1 to be 2",
    "verify\tRun pnpm verify\t2026-01-01T00:00:01.0000000Z  ❯ scripts/example.test.ts:5:13",
    "verify\tRun pnpm verify\t2026-01-01T00:00:02.0000000Z ##[error]Process completed with exit code 1.",
    "verify\tRun pnpm verify\t2026-01-01T00:00:03.0000000Z Post job cleanup.",
  ].join("\n");
  const { outcome, json } = await wait(
    [
      pr([
        suite("FAILURE", { name: "verify" }),
        suite("SUCCESS", { name: "Merge check", jobId: 43 }),
      ]),
    ],
    {
      extra: [
        ["gh run view --job 42 --log-failed --repo BraveHeart-tex/Bloom", log],
      ],
    },
  );

  expect(outcome.status).toBe(1);
  expect(json).toEqual({
    result: "failed",
    url,
    head,
    mergeState: "BLOCKED",
    failed: [
      {
        name: "verify",
        conclusion: "FAILURE",
        url: "https://github.com/BraveHeart-tex/Bloom/actions/runs/1/job/42",
        report: [
          "Failed step: unknown",
          "",
          "scripts/example.test.ts > adds",
          "  At: scripts/example.test.ts:5",
          "  Error: expected 1 to be 2",
          "  Rerun: pnpm test --project tooling scripts/example.test.ts -t adds",
        ].join("\n"),
      },
    ],
  });
});

test("reports a failing check whose log cannot be read with the command that prints it", async () => {
  const { json } = await wait([pr([suite("FAILURE")])], {
    extra: [
      ["gh run view --job 42", new Error("gh run view failed: log not found")],
    ],
  });

  expect(json.failed).toEqual([
    {
      name: "Merge check",
      conclusion: "FAILURE",
      url: "https://github.com/BraveHeart-tex/Bloom/actions/runs/1/job/42",
      report:
        "Its log cannot be read. Full log: scripts/gh.sh run view --job 42 --log --repo BraveHeart-tex/Bloom",
    },
  ]);
});

test("reports a conflict, on which GitHub runs no pull_request workflows", async () => {
  const { outcome, json } = await wait([
    pr([suite(null)], { mergeable: "CONFLICTING" }),
  ]);

  expect(outcome.status).toBe(1);
  expect(json).toEqual({
    result: "conflict",
    url,
    head,
    mergeState: "BLOCKED",
  });
});

test("never counts a passing older head, and reports head-changed once the PR moves past it", async () => {
  const { outcome, json } = await wait([
    pr([suite("SUCCESS")], { oid: older }),
  ]);

  expect(outcome.status).toBe(1);
  expect(json).toEqual({
    result: "head-changed",
    url,
    head,
    mergeState: "BLOCKED",
    current: older,
  });
});

test("waits out a PR that lags behind the push, then judges the local HEAD", async () => {
  const { json } = await wait(
    [
      pr([suite("SUCCESS")], { oid: older }),
      pr([suite(null)]),
      pr([suite("FAILURE")]),
      pr([suite("SUCCESS")]),
    ],
    {
      extra: [["gh run view --job 42", ""]],
    },
  );

  expect(json.result).toBe("failed");
});

test("times out while a required check stays pending", async () => {
  const { outcome, json, clock } = await wait([pr([suite(null)])], {
    timeoutSeconds: 900,
  });

  expect(outcome.status).toBe(8);
  expect(json).toEqual({ result: "timeout", url, head, mergeState: "BLOCKED" });
  expect(clock.elapsed()).toBe(900_000);
});

test("a listener event triggers a reread long before the fallback reread", async () => {
  const fallback = await wait([pr([suite(null)]), pr([suite("SUCCESS")])]);
  const evented = await wait([pr([suite(null)]), pr([suite("SUCCESS")])], {
    onRead: (read, listeners) => {
      if (read === 0) listeners[0]?.emit();
    },
  });

  expect(evented.json.result).toBe("passed");
  expect(evented.clock.elapsed()).toBeLessThan(fallback.clock.elapsed());
});

test("writes each check's state change to progress once", async () => {
  const { progress } = await wait([
    pr([suite(null)]),
    pr([suite(null)]),
    pr([suite("SUCCESS")]),
  ]);

  expect(
    progress.filter((line) => line.startsWith("[pr:wait] Merge check")),
  ).toEqual([
    "[pr:wait] Merge check: IN_PROGRESS",
    "[pr:wait] Merge check: SUCCESS",
  ]);
});

test("starts no new listener when the one it kills on finishing closes", async () => {
  const { outcome, clock, started } = await wait([
    pr([suite(null)]),
    pr([suite("SUCCESS")]),
  ]);
  expect(outcome.status).toBe(0);
  expect(clock.elapsed()).toBeGreaterThan(60_000);

  started[0]?.close();

  expect(started).toHaveLength(1);
});
