import { expect, test } from "vitest";
import { runPrApprove } from "./pr-approve.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";
const head = "c".repeat(40);
const base = "b".repeat(40);
const mergeBase = "a".repeat(40);

const approve = (
  args: string[],
  overrides: object = {},
  changes: readonly string[] = ["apps/web/src/x.ts"],
) => {
  const { runner, calls } = fakeRunner([
    [
      "gh pr view 7",
      JSON.stringify({
        number: 7,
        url,
        state: "OPEN",
        isDraft: true,
        baseRefName: "main",
        headRefOid: head,
        baseRefOid: base,
        ...overrides,
      }),
    ],
    ["git fetch origin", ""],
    [`git merge-base ${base} ${head}`, `${mergeBase}\n`],
    [
      `git diff --name-status -z --no-renames ${mergeBase} ${head}`,
      changes.map((path) => `M\0${path}\0`).join(""),
    ],
    ["gh api", "{}"],
    ["gh pr ready", ""],
    ["gh pr comment", ""],
  ]);
  const outcome = runPrApprove(["7", ...args], runner);
  const writes = calls
    .map(({ line }) => line)
    .filter((line) => line.startsWith("gh") && !line.startsWith("gh pr view"));
  return { outcome, writes };
};

const status = (description: string) =>
  `gh api repos/BraveHeart-tex/Bloom/statuses/${head} -f state=success -f context=Reviewed -f description=${description}`;
const ready = "gh pr ready 7 --repo BraveHeart-tex/Bloom";
const queue =
  "gh pr comment 7 --repo BraveHeart-tex/Bloom --body @Mergify queue";

test.each([
  {
    name: "a reviewed draft, then marks it ready",
    args: ["--head", head],
    isDraft: true,
    writes: [status("Reviewed at this commit"), ready],
  },
  {
    name: "a reviewed PR that is not a draft, then asks Mergify to queue it",
    args: ["--head", head],
    isDraft: false,
    writes: [status("Reviewed at this commit"), queue],
  },
  {
    name: "an unreviewed draft with the reason, then marks it ready",
    args: ["--no-review", " typo in a doc "],
    isDraft: true,
    writes: [status("Not reviewed: typo in a doc"), ready],
  },
])(
  "sets the Reviewed status on the head of $name",
  ({ args, isDraft, writes }) => {
    const result = approve(args, { isDraft });

    expect(result.outcome.stderr).toBeUndefined();
    expect(result.outcome.status).toBe(0);
    expect(result.outcome.stdout).toContain(head);
    expect(result.writes).toEqual(writes);
  },
);

test.each([
  {
    name: "the head is not the reviewed commit",
    args: ["--head", "d".repeat(40)],
    cause: `head is ${head}, not the reviewed ${"d".repeat(40)}`,
  },
  {
    name: "--head is a short commit",
    args: ["--head", head.slice(0, 7)],
    cause: "full 40-character commit SHA",
  },
  {
    name: "the PR is not open",
    args: ["--head", head],
    pr: { state: "MERGED" },
    cause: "is MERGED, not open",
  },
  {
    name: "the PR is stacked on another branch",
    args: ["--head", head],
    pr: { baseRefName: "feat/lower" },
    cause: "base is feat/lower, not main",
  },
  {
    name: "the --no-review reason is empty",
    args: ["--no-review", "  "],
    cause: "--no-review needs a reason",
  },
  {
    name: "the --no-review reason does not fit a commit status",
    args: ["--no-review", "x".repeat(127)],
    cause: "at most 126 characters",
  },
  {
    name: "--no-review is used on a guardrail change",
    args: ["--no-review", "small"],
    changes: ["apps/web/src/x.ts", "knip.json"],
    cause: "changes guardrail files, which always need a review: knip.json",
  },
  { name: "neither option is given", args: [], cause: "Usage:" },
  {
    name: "both options are given",
    args: ["--head", head, "--no-review", "small"],
    cause: "Usage:",
  },
])("writes nothing and says why when $name", ({ args, pr, changes, cause }) => {
  const { outcome, writes } = approve(args, pr, changes);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(cause);
  expect(writes).toEqual([]);
});
