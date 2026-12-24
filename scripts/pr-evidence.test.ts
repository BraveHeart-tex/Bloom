import { describe, expect, test } from "vitest";
import { reportSize, validateHandoff } from "./pr-evidence.ts";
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

const sizeRoutes = (net: number): Parameters<typeof fakeRunner>[0] => [
  ["git merge-base origin/main HEAD", "m0\n"],
  [
    "git diff --numstat",
    [
      `${String(net + 5)}\t5\tscripts/x.ts`,
      "900\t0\tscripts/x.test.ts",
      "",
    ].join("\0"),
  ],
];

function handoff(pr: { title: string; body: string }, net = 25) {
  const fake = fakeRunner([
    ["git rev-parse HEAD", `${head}\n`],
    ...sizeRoutes(net),
    ...projectRoutes,
  ]);
  return { outcome: validateHandoff(pr, fake.runner), calls: fake.calls };
}

test("accepts a valid title and body and sets the issue's Status In Review", () => {
  const { outcome, calls } = handoff({ title, body: body() });

  expect(outcome).toEqual({
    status: 0,
    stdout:
      "PR title and evidence validated. #73 Status set to In Review.\nNet source lines (limit 400): 25",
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
      "Remove closing keywords such as `Fixes #73`; closeout on merge closes the issue.",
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
      "Remove closing keywords such as `Resolves: https://github.com/BraveHeart-tex/Bloom/issues/73`; closeout on merge closes the issue.",
  },
  {
    defect: "a closing keyword in the title",
    pr: { title: `${title}, closes BraveHeart-tex/Bloom#73`, body: body() },
    message:
      "Remove closing keywords such as `closes BraveHeart-tex/Bloom#73`; closeout on merge closes the issue.",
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

const oversized =
  "Net source lines (limit 400): 401. Split the PR, or add a `Size exception: <reason>` line to the description.";

test("accepts a PR at the size limit", () => {
  const { outcome } = handoff({ title, body: body() }, 400);

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain("Net source lines (limit 400): 400");
});

test.each([
  { name: "no exception", before: "" },
  { name: "an exception without a reason", before: "Size exception:  " },
  {
    name: "an exception whose reason is on the next line",
    before: "Size exception:\nOne atomic migration.",
  },
])(
  "rejects a PR over the size limit with $name and leaves the Status alone",
  ({ before }) => {
    const { outcome, calls } = handoff({ title, body: body({ before }) }, 401);

    expect(outcome).toEqual({ status: 1, stderr: oversized });
    expect(calls.some((call) => call.line.includes("item-edit"))).toBe(false);
  },
);

test.each([
  {
    net: 400,
    expected: { status: 0, stdout: "Net source lines (limit 400): 400" },
  },
  { net: 401, expected: { status: 1, stderr: oversized } },
])(
  "reports the size alone at $net lines and changes no Status",
  ({ net, expected }) => {
    const fake = fakeRunner(sizeRoutes(net));

    expect(reportSize(fake.runner)).toEqual(expected);
  },
);

test("accepts a PR over the size limit whose exception has a reason", () => {
  const { outcome } = handoff(
    { title, body: body({ before: "Size exception: one atomic migration." }) },
    401,
  );

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain("Net source lines (limit 400): 401");
});

test.each([
  { name: "the --base branch", base: "origin/feat/lower", net: 120 },
  { name: "origin/main without --base", base: undefined, net: 520 },
])("counts the net source lines since $name", ({ base, net }) => {
  const { runner } = fakeRunner([
    ["git rev-parse HEAD", `${head}\n`],
    ["git merge-base origin/feat/lower HEAD", "lower\n"],
    ["git merge-base origin/main HEAD", "main\n"],
    ["git diff --numstat -z -M lower HEAD", "120\t0\tscripts/x.ts\0"],
    ["git diff --numstat -z -M main HEAD", "520\t0\tscripts/x.ts\0"],
    ...projectRoutes,
  ]);
  const pr = { title, body: body({ before: "Size exception: one slice." }) };

  expect(validateHandoff(pr, runner, { base }).stdout).toContain(
    `Net source lines (limit 400): ${String(net)}`,
  );
});

describe("--maintenance", () => {
  const maintenanceTitle = "chore(#84): add pnpm worktree";
  const maintenanceBody =
    "Ports the helper.\n\nMaintenance under #84, which stays open.\n";

  function maintenance(pr: { title: string; body: string }, net = 25) {
    const fake = fakeRunner(sizeRoutes(net));
    return {
      outcome: validateHandoff(pr, fake.runner, { maintenance: true }),
      calls: fake.calls,
    };
  }

  test("accepts a #84 PR with no completion line or Evidence and changes no Status", () => {
    const { outcome, calls } = maintenance({
      title: maintenanceTitle,
      body: maintenanceBody,
    });

    expect(outcome).toEqual({
      status: 0,
      stdout:
        "Maintenance PR title and body validated. #84 stays open; no Status changed.\nNet source lines (limit 400): 25",
    });
    expect(calls.filter((call) => call.command !== "git")).toEqual([]);
  });

  test("refuses a PR over the size limit", () => {
    const pr = { title: maintenanceTitle, body: maintenanceBody };

    expect(maintenance(pr, 401).outcome).toEqual({
      status: 1,
      stderr: oversized,
    });
  });

  test.each([
    {
      defect: "an attribution footer",
      pr: {
        title: maintenanceTitle,
        body: `${maintenanceBody}\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n`,
      },
      message:
        "Remove attribution lines such as Co-Authored-By or Generated with.",
    },
    {
      defect: "a title naming another issue",
      pr: { title: "chore(#85): add pnpm worktree", body: maintenanceBody },
      message: "A maintenance PR title names (#84), as in chore(#84): subject.",
    },
    {
      defect: "a completion line",
      pr: {
        title: maintenanceTitle,
        body: `Complete Bloom issue: #84\n\n${maintenanceBody}`,
      },
      message: "Remove the `Complete Bloom issue` line: #84 stays open.",
    },
    {
      defect: "a closing keyword",
      pr: { title: maintenanceTitle, body: `Fixes #84\n${maintenanceBody}` },
      message:
        "Remove closing keywords such as `Fixes #84`; closeout on merge closes the issue.",
    },
    {
      defect: "a TODO",
      pr: { title: maintenanceTitle, body: `TODO\n${maintenanceBody}` },
      message: "Replace every TODO in the title and body.",
    },
  ])("refuses $defect", ({ pr, message }) => {
    expect(maintenance(pr).outcome).toEqual({ status: 1, stderr: message });
  });
});
