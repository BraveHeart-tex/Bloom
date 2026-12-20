import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { startIssue } from "./issue-start.ts";
import { fakeRunner, projectRoutes } from "./test-support/fake-runner.ts";

const head = "a".repeat(40);

function issue(overrides: object = {}) {
  return JSON.stringify({
    number: 73,
    title: "Recipes: test issue",
    url: "https://github.com/BraveHeart-tex/Bloom/issues/73",
    body: "Placeholder body.",
    state: "OPEN",
    comments: [],
    parent: null,
    subIssues: { nodes: [] },
    blockedBy: { nodes: [] },
    ...overrides,
  });
}

test("refuses a closed issue and leaves its Status alone", () => {
  const { runner, calls } = fakeRunner([
    ["gh issue view 73", issue({ state: "CLOSED" })],
    ["git rev-parse HEAD", head],
    ...projectRoutes,
  ]);

  const outcome = startIssue("73", runner);

  expect(outcome).toEqual({
    status: 1,
    stderr: "Not starting: #73 is closed.",
  });
  expect(calls.some((call) => call.line.includes("item-edit"))).toBe(false);
});

test("refuses an issue with an open blocker, naming it", () => {
  const blockedBy = {
    nodes: [
      { number: 70, state: "CLOSED" },
      { number: 71, state: "OPEN" },
    ],
  };
  const { runner, calls } = fakeRunner([
    ["gh issue view 73", issue({ blockedBy })],
    ["git rev-parse HEAD", head],
    ...projectRoutes,
  ]);

  const outcome = startIssue("73", runner);

  expect(outcome).toEqual({
    status: 1,
    stderr: "Not starting: #73 has open blockers: #71.",
  });
  expect(calls.some((call) => call.line.includes("item-edit"))).toBe(false);
});

test("sets Status In Progress and prints the issue, its relations, images and base (writes a temp file)", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const image = "https://github.com/user-attachments/assets/frame-1";
  const other = "https://github.com/user-attachments/assets/notes-1";
  const { runner, calls } = fakeRunner([
    [
      "gh issue view https://github.com/BraveHeart-tex/Bloom/issues/73",
      issue({
        body: `See ${image} and ${other}.`,
        comments: [
          {
            author: { login: "test-account-a" },
            createdAt: "2026-01-01T00:00:00Z",
            body: "Hi",
          },
        ],
        parent: { number: 70, state: "OPEN", title: "dropped" },
        subIssues: { nodes: [{ number: 74, state: "OPEN" }] },
        blockedBy: { nodes: [{ number: 72, state: "CLOSED" }] },
      }),
    ],
    ["git rev-parse HEAD", `${head}\n`],
    [`gh api ${image}`, png],
    [`gh api ${other}`, "plain text"],
    ...projectRoutes,
  ]);

  const outcome = startIssue(
    "https://github.com/BraveHeart-tex/Bloom/issues/73",
    runner,
  );

  expect(outcome.status).toBe(0);
  const printed = JSON.parse(outcome.stdout ?? "") as {
    images: { url: string; path: string | null }[];
  };
  expect(printed).toEqual({
    issue: {
      number: 73,
      title: "Recipes: test issue",
      url: "https://github.com/BraveHeart-tex/Bloom/issues/73",
      body: `See ${image} and ${other}.`,
      comments: [
        {
          author: "test-account-a",
          createdAt: "2026-01-01T00:00:00Z",
          body: "Hi",
        },
      ],
    },
    images: [
      { url: image, path: expect.stringMatching(/frame-1\.png$/) as unknown },
      { url: other, path: null },
    ],
    parent: { number: 70, state: "OPEN" },
    subIssues: [{ number: 74, state: "OPEN" }],
    blockedBy: [{ number: 72, state: "CLOSED" }],
    base: head,
  });
  expect(readFileSync(printed.images[0]?.path ?? "")).toEqual(Buffer.from(png));
  expect(calls.find((call) => call.line.includes("item-edit"))?.line).toBe(
    "gh project item-edit --id item-73 --project-id project-1 --field-id status-field --single-select-option-id option-progress",
  );
});

test("adds an issue missing from the Project before setting its Status", () => {
  const empty = JSON.stringify({
    data: {
      node: {
        items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
      },
    },
  });
  const { runner, calls } = fakeRunner([
    ["gh issue view 73", issue()],
    ["git rev-parse HEAD", head],
    ["query BloomProjectIssue(", empty],
    [
      "gh project item-add 6 --owner BraveHeart-tex",
      JSON.stringify({ id: "item-new" }),
    ],
    ...projectRoutes,
  ]);

  expect(startIssue("73", runner).status).toBe(0);
  expect(calls.find((call) => call.line.includes("item-edit"))?.line).toContain(
    "--id item-new",
  );
});

test("names the project scope refresh when the token lacks it", () => {
  const { runner } = fakeRunner([
    ["gh issue view 73", issue()],
    ["git rev-parse HEAD", head],
    [
      "query BloomProject(",
      new Error(
        "gh api graphql failed: INSUFFICIENT_SCOPES: requires the read:project scope",
      ),
    ],
  ]);

  expect(startIssue("73", runner).stderr).toContain(
    "gh auth refresh -s project",
  );
});
