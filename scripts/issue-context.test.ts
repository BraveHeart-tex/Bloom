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

  const outcome = issueContext(["73"], runner);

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
    JSON.parse(issueContext(["73"], runner).stdout ?? "") as unknown,
  ).toMatchObject({ issue: { status: null }, parent: null, siblings: [] });
});

test("refuses an issue in another repository", () => {
  const url = "https://github.com/other/repo/issues/73";
  const { runner } = fakeRunner([["gh issue view", issue({ url })]]);

  expect(issueContext([url], runner)).toEqual({
    status: 1,
    stderr: `Expected an issue in BraveHeart-tex/Bloom, got ${url}.`,
  });
});

test("--with prints only the chosen issues, with whole bodies and long comments visibly cut", () => {
  const long = "x".repeat(501);
  const comment = (body: string, id: number) => ({
    author: { login: "bora" },
    createdAt: "2026-06-15T12:00:00Z",
    body,
    url: `${related(33).url}#issuecomment-${String(id)}`,
  });
  const { runner, calls } = fakeRunner([
    [
      "gh issue view 33",
      issue({
        ...related(33),
        body: long,
        comments: [comment("x".repeat(500), 1), comment(long, 2)],
      }),
    ],
    ["gh issue view 60", issue({ ...related(60, "CLOSED"), comments: [] })],
  ]);

  const outcome = issueContext(["--with", "33,#60,33"], runner);

  const printed = {
    author: "bora",
    createdAt: "2026-06-15T12:00:00Z",
    body: "x".repeat(500),
  };
  const labels = ["bug", "needs-triage"];
  expect(outcome.stderr).toBeUndefined();
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    related: [
      {
        ...brief(33),
        labels,
        body: long,
        comments: [
          printed,
          { ...printed, cutCharacters: 1, url: comment(long, 2).url },
        ],
      },
      { ...brief(60, "CLOSED"), labels, body: "The body.", comments: [] },
    ],
  });
  expect(calls).toHaveLength(2);
});

test("an issue and --with print both", () => {
  const { runner } = fakeRunner([
    ["gh issue view 73", issue()],
    ["gh issue view 33", issue(related(33))],
  ]);

  expect(
    JSON.parse(
      issueContext(["73", "--with", "33"], runner).stdout ?? "",
    ) as unknown,
  ).toMatchObject({ issue: { number: 73 }, related: [{ number: 33 }] });
});

test("refuses a --with list that is not issue numbers before reading anything", () => {
  const { runner, calls } = fakeRunner([]);

  expect(issueContext(["73", "--with", "33,"], runner)).toEqual({
    status: 1,
    stderr: '--with takes issue numbers such as 33,60, got "33,".',
  });
  expect(calls).toEqual([]);
});
