import { expect, test } from "vitest";
import { prContext } from "./pr-context.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";
const head = "c".repeat(40);

function pr(body: string) {
  return JSON.stringify({
    number: 7,
    title: "feat(#73): add x",
    state: "OPEN",
    url,
    headRefOid: head,
    body,
    files: [
      { path: "apps/web/src/x.ts", additions: 30, deletions: 5 },
      { path: "apps/web/src/x.test.ts", additions: 80, deletions: 0 },
      {
        path: "apps/web/src/test-support/fake.ts",
        additions: 12,
        deletions: 0,
      },
      { path: "docs/spec/README.md", additions: 2, deletions: 2 },
      { path: "pnpm-lock.yaml", additions: 400, deletions: 10 },
    ],
    statusCheckRollup: [
      { name: "Full verify", conclusion: "SUCCESS", status: "COMPLETED" },
      {
        name: "Merge check",
        conclusion: "SUCCESS",
        startedAt: "2026-12-23T15:09:27Z",
      },
      {
        name: "Merge check",
        conclusion: "FAILURE",
        startedAt: "2026-12-23T15:06:31Z",
      },
      { name: "Deploy", conclusion: "", status: "IN_PROGRESS" },
      { context: "GitGuardian", state: "SUCCESS" },
    ],
  });
}

const diff = [
  "diff --git a/apps/web/src/x.ts b/apps/web/src/x.ts",
  "+export const x = 1;",
  "diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml",
  "+  lock: bulk",
  "diff --git a/docs/spec/README.md b/docs/spec/README.md",
  "+A rule.",
  "",
].join("\n");

test("prints each check's latest run, file kinds, net source lines, the linked issue, the description and the diff without excluded files", () => {
  const body = "Complete Bloom issue: #73\n\n## Evidence\n\nHead commit: x\n";
  const { runner } = fakeRunner([
    ["gh pr view 7", pr(body)],
    [
      "gh issue view 73",
      JSON.stringify({
        title: "Add x",
        state: "OPEN",
        body: "## Acceptance criteria\n- [ ] x works\n",
      }),
    ],
    ["gh pr diff 7", diff],
  ]);

  const outcome = prContext("7", runner);

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toBe(
    [
      "# PR #7: feat(#73): add x",
      "",
      `OPEN ${url}`,
      `Head commit: ${head}`,
      "",
      "## Checks",
      "Full verify=SUCCESS, Merge check=SUCCESS, Deploy=IN_PROGRESS, GitGuardian=SUCCESS",
      "",
      "## Files",
      "source   +30 -5 apps/web/src/x.ts",
      "test     +80 -0 apps/web/src/x.test.ts",
      "test     +12 -0 apps/web/src/test-support/fake.ts",
      "docs     +2 -2 docs/spec/README.md",
      "excluded +400 -10 pnpm-lock.yaml",
      "Net source lines (split rule ~400): 25",
      "",
      "## Issue #73 (OPEN): Add x",
      "",
      "## Acceptance criteria",
      "- [ ] x works",
      "",
      "## Description",
      "",
      body.trim(),
      "",
      "## Diff",
      "Omitted: pnpm-lock.yaml",
      "",
      "diff --git a/apps/web/src/x.ts b/apps/web/src/x.ts",
      "+export const x = 1;",
      "diff --git a/docs/spec/README.md b/docs/spec/README.md",
      "+A rule.",
    ].join("\n"),
  );
});

test("says so when the description links no issue", () => {
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", pr("No link here.")],
    ["gh pr diff 7", ""],
  ]);

  expect(prContext("7", runner).stdout).toContain(
    "## Issue\nNo `Complete Bloom issue: #<n>` line in the description.",
  );
  expect(calls.some((call) => call.line.includes("issue view"))).toBe(false);
});

test("reports a failed gh call", () => {
  const { runner } = fakeRunner([
    ["gh pr view 7", new Error("gh pr view failed: no pull request")],
  ]);

  expect(prContext("7", runner)).toEqual({
    status: 1,
    stderr: "gh pr view failed: no pull request",
  });
});
