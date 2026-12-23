import { expect, test } from "vitest";
import { issueContext } from "./issue-context.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const related = (number: number, state = "OPEN") => ({
  id: `I_${String(number)}`,
  number,
  state,
  title: `Issue ${String(number)}`,
  url: `https://github.com/BraveHeart-tex/Bloom/issues/${String(number)}`,
});
const brief = (number: number, state = "OPEN") => ({
  number,
  state,
  title: `Issue ${String(number)}`,
});

const issue = (overrides: object = {}) =>
  JSON.stringify({
    ...related(73),
    body: "The body.",
    labels: [{ name: "bug" }, { name: "needs-triage" }],
    projectItems: [
      { title: "Another project", status: { name: "Done" } },
      { title: "Bloom", status: { name: "Backlog" } },
    ],
    comments: [
      { author: null, createdAt: "2026-06-15T12:00:00Z", body: "A comment." },
    ],
    parent: null,
    subIssues: { nodes: [] },
    blockedBy: { nodes: [] },
    blocking: { nodes: [] },
    ...overrides,
  });

test("prints the issue with every related issue reduced to number, state and title, and only reads", () => {
  const { runner, calls } = fakeRunner([
    [
      "gh issue view 73",
      issue({
        parent: related(5),
        subIssues: { nodes: [related(80)] },
        blockedBy: { nodes: [related(70, "CLOSED")] },
        blocking: { nodes: [related(90)] },
      }),
    ],
    [
      "gh issue view 5",
      JSON.stringify({
        subIssues: { nodes: [related(72, "CLOSED"), related(73), related(74)] },
      }),
    ],
  ]);

  const outcome = issueContext("73", runner);

  expect(outcome.stderr).toBeUndefined();
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    issue: {
      ...brief(73),
      url: related(73).url,
      status: "Backlog",
      labels: ["bug", "needs-triage"],
      body: "The body.",
      comments: [
        { author: null, createdAt: "2026-06-15T12:00:00Z", body: "A comment." },
      ],
    },
    parent: brief(5),
    siblings: [brief(72, "CLOSED"), brief(74)],
    subIssues: [brief(80)],
    blockedBy: [brief(70, "CLOSED")],
    blocking: [brief(90)],
  });
  expect(calls.map(({ line }) => line.split(" ").slice(0, 4))).toEqual([
    ["gh", "issue", "view", "73"],
    ["gh", "issue", "view", "5"],
  ]);
});

test("an issue with no parent or Project item has no siblings and a null status", () => {
  const { runner } = fakeRunner([
    ["gh issue view 73", issue({ projectItems: [] })],
  ]);

  expect(
    JSON.parse(issueContext("73", runner).stdout ?? "") as unknown,
  ).toMatchObject({ issue: { status: null }, parent: null, siblings: [] });
});

test("refuses an issue in another repository", () => {
  const url = "https://github.com/other/repo/issues/73";
  const { runner } = fakeRunner([["gh issue view", issue({ url })]]);

  expect(issueContext(url, runner)).toEqual({
    status: 1,
    stderr: `Expected an issue in BraveHeart-tex/Bloom, got ${url}.`,
  });
});
