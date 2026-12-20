import { expect, test } from "vitest";
import { validateHandoff } from "./pr-evidence.ts";
import { fakeRunner, projectRoutes } from "./test-support/fake-runner.ts";

const head = "a".repeat(40);
const title = "feat(#73): add issue start and PR recipes";
const evidence =
  "https://github.com/BraveHeart-tex/Bloom/issues/73#issuecomment-1";

function body({
  before = "",
  evidenceLines = [`Head commit: ${head}`, `- Acceptance: ${evidence}`],
  after = "",
} = {}) {
  return [
    "Complete Bloom issue: #73",
    "",
    "Adds the recipes.",
    before,
    "## Evidence",
    "",
    ...evidenceLines,
    "",
    after,
  ].join("\n");
}

function handoff(pr: { title: string; body: string }) {
  const fake = fakeRunner([
    ["git rev-parse HEAD", `${head}\n`],
    ...projectRoutes,
  ]);
  return { outcome: validateHandoff(pr, fake.runner), calls: fake.calls };
}

test("accepts a valid title and body and sets the issue's Status In Review", () => {
  const { outcome, calls } = handoff({ title, body: body() });

  expect(outcome).toEqual({
    status: 0,
    stdout: "PR title and evidence validated. #73 Status set to In Review.",
  });
  expect(calls.find((call) => call.line.includes("item-edit"))?.line).toContain(
    "--single-select-option-id option-review",
  );
});

test.each([
  {
    defect: "no completion line",
    pr: { title, body: body().replace("Complete Bloom issue: #73", "") },
    message: "Expected exactly one `Complete Bloom issue: #<n>` line, found 0.",
  },
  {
    defect: "two completion lines",
    pr: { title, body: body({ after: "Complete Bloom issue: #74" }) },
    message: "Expected exactly one `Complete Bloom issue: #<n>` line, found 2.",
  },
  {
    defect: "a malformed completion line",
    pr: {
      title,
      body: body().replace(
        "Complete Bloom issue: #73",
        "Complete Bloom issue: 73",
      ),
    },
    message: "Expected exactly one `Complete Bloom issue: #<n>` line, found 0.",
  },
  {
    defect: "no Evidence section",
    pr: { title, body: body().replace("## Evidence", "## Proof") },
    message: "Missing ## Evidence section.",
  },
  {
    defect: "an empty Evidence section",
    pr: {
      title,
      body: body({
        evidenceLines: [],
        after: "## Notes\n\nHead commit: " + head,
      }),
    },
    message: "The ## Evidence section is empty.",
  },
  {
    defect: "no Head commit line",
    pr: { title, body: body({ evidenceLines: [`- Acceptance: ${evidence}`] }) },
    message: `## Evidence must have one \`Head commit:\` line naming HEAD ${head}, found 0.`,
  },
  {
    defect: "a Head commit line outside the Evidence section",
    pr: {
      title,
      body: body({
        evidenceLines: [`- Acceptance: ${evidence}`],
        before: `Head commit: ${head}`,
      }),
    },
    message: `## Evidence must have one \`Head commit:\` line naming HEAD ${head}, found 0.`,
  },
  {
    defect: "a stale Head commit",
    pr: {
      title,
      body: body({ evidenceLines: [`Head commit: ${"b".repeat(40)}`] }),
    },
    message: `## Evidence names Head commit ${"b".repeat(40)}, but HEAD is ${head}. Run pnpm pr:evidence-head after pushing.`,
  },
  {
    defect: "a TODO in the body",
    pr: { title, body: body({ after: "TODO: add the CI link" }) },
    message: "Replace every TODO in the title and body.",
  },
  {
    defect: "a TODO in the title",
    pr: { title: `${title} TODO`, body: body() },
    message: "Replace every TODO in the title and body.",
  },
  {
    defect: "a closing keyword in the body",
    pr: { title, body: body({ after: "Fixes #73" }) },
    message:
      "Remove closing keywords such as `Fixes #73`; closeout closes the issue after merge.",
  },
  {
    defect: "a closing keyword with an issue URL",
    pr: {
      title,
      body: body({
        after: "Resolves: https://github.com/BraveHeart-tex/Bloom/issues/73",
      }),
    },
    message:
      "Remove closing keywords such as `Resolves: https://github.com/BraveHeart-tex/Bloom/issues/73`; closeout closes the issue after merge.",
  },
  {
    defect: "a closing keyword in the title",
    pr: { title: `${title}, closes BraveHeart-tex/Bloom#73`, body: body() },
    message:
      "Remove closing keywords such as `closes BraveHeart-tex/Bloom#73`; closeout closes the issue after merge.",
  },
  {
    defect: "a Co-Authored-By line",
    pr: {
      title,
      body: body({
        after: "Co-Authored-By: Test Account <test-account-a@example.com>",
      }),
    },
    message:
      "Remove attribution lines such as Co-Authored-By or Generated with.",
  },
  {
    defect: "a Generated with line",
    pr: {
      title,
      body: body({ after: "🤖 Generated with [a tool](https://example.com)" }),
    },
    message:
      "Remove attribution lines such as Co-Authored-By or Generated with.",
  },
  {
    defect: "an attribution title",
    pr: { title: "Generated with a tool", body: body() },
    message:
      "Remove attribution lines such as Co-Authored-By or Generated with.",
  },
  {
    defect: "an empty title",
    pr: { title: "  ", body: body() },
    message: "PR title must be one nonempty line.",
  },
])("rejects $defect and leaves the Status alone", ({ pr, message }) => {
  const { outcome, calls } = handoff(pr);

  expect(outcome).toEqual({ status: 1, stderr: message });
  expect(calls.some((call) => call.line.includes("item-edit"))).toBe(false);
});

test("does not count prose that mentions fixing an issue as a closing keyword", () => {
  const { outcome } = handoff({
    title,
    body: body({ after: "This fixes the flake noted in the #73 thread." }),
  });

  expect(outcome.status).toBe(0);
});
