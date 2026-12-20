import { expect, test } from "vitest";
import { postEvidence } from "./evidence-post.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const sha = "0123456789abcdef0123456789abcdef01234567";
const entryUrl =
  "https://github.com/BraveHeart-tex/Bloom/issues/75#issuecomment-101";
const linkUrl =
  "https://github.com/BraveHeart-tex/Bloom/issues/66#issuecomment-102";

const flags = [
  "75",
  "--title",
  "seeded violations fail verify",
  "--who",
  "coding agent",
  "--environment",
  "local",
  "--commit",
  sha,
  "--covers",
  "CI gate violations demonstrably fail",
  "--steps",
  "pnpm verify:seeds",
  "--expected",
  "every seed fails its step",
  "--observed",
  "7 of 7 seeds failed their step",
  "--result",
  "pass",
  "--artifacts",
  "none",
];

const entry = (heading: string) =>
  [
    heading,
    "",
    "- Date: 2026-12-20",
    "- Who: coding agent",
    `- Environment: local; commit ${sha}`,
    "- Covers: CI gate violations demonstrably fail",
    "- Steps: pnpm verify:seeds",
    "- Expected: every seed fails its step",
    "- Observed: 7 of 7 seeds failed their step",
    "- Result: pass",
    "- Artifacts: none",
    "",
  ].join("\n");

function post(args: string[], files: Record<string, string> = {}) {
  const fake = fakeRunner([
    ["gh issue comment 75", `${entryUrl}\n`],
    ["gh issue comment 66", `${linkUrl}\n`],
  ]);
  const outcome = postEvidence(args, {
    runner: fake.runner,
    today: () => new Date("2026-12-20T12:00:00Z"),
    readFile: (path) => {
      const text = files[path];
      if (text === undefined) throw new Error(`ENOENT: ${path}`);
      return text;
    },
  });
  const comments = fake.calls.map((call) => ({
    line: call.line,
    body: call.input,
  }));
  return { outcome, comments };
}

test("posts an acceptance entry in the documented format and prints its URL", () => {
  const { outcome, comments } = post(flags);

  expect(comments).toEqual([
    {
      line: "gh issue comment 75 --body-file -",
      body: entry("## Evidence: acceptance - seeded violations fail verify"),
    },
  ]);
  expect(outcome).toEqual({ status: 0, stdout: entryUrl });
});

test("heads a gate entry with the gate and links it on the gate's record issue", () => {
  const { outcome, comments } = post([...flags, "--gate", "O1", "--item", "2"]);

  expect(comments).toEqual([
    {
      line: "gh issue comment 75 --body-file -",
      body: entry("## Evidence: O1 - seeded violations fail verify"),
    },
    {
      line: "gh issue comment 66 --body-file -",
      body: `O1 evidence, item 2: ${entryUrl}\n`,
    },
  ]);
  expect(outcome).toEqual({
    status: 0,
    stdout: `${entryUrl}\nGate record link: ${linkUrl}`,
  });
});

test("links a P1 entry on the record issue named by --record", () => {
  const { comments } = post([
    ...flags,
    "--gate",
    "P1",
    "--item",
    "1",
    "--record",
    "30",
  ]);

  expect(comments.map((comment) => comment.line)).toEqual([
    "gh issue comment 75 --body-file -",
    "gh issue comment 30 --body-file -",
  ]);
});

test("builds the entry from a filled template file, with flags overriding it", () => {
  const template = [
    "- Title: from the template",
    "- Date: 2026-12-01",
    "- Who: coding agent",
    "- Environment: CI",
    `- Commit: ${sha}`,
    "- Device: iPhone 15, iOS 26.1 (23B85), installed Home Screen app",
    "- Covers: CI gate violations demonstrably fail",
    "- Steps:",
    "  1. pnpm install",
    "  2. pnpm verify:seeds",
    "- Expected: every seed fails its step",
    "- Observed: 7 of 7 seeds failed their step",
    "- Result: fail",
    "- Artifacts: none",
  ].join("\n");

  const { comments } = post(["75", "--from", "entry.md", "--result", "pass"], {
    "entry.md": template,
  });

  expect(comments[0]?.body).toBe(
    [
      "## Evidence: acceptance - from the template",
      "",
      "- Date: 2026-12-01",
      "- Who: coding agent",
      `- Environment: CI; commit ${sha}`,
      "- Device: iPhone 15, iOS 26.1 (23B85), installed Home Screen app",
      "- Covers: CI gate violations demonstrably fail",
      "- Steps:",
      "  1. pnpm install",
      "  2. pnpm verify:seeds",
      "- Expected: every seed fails its step",
      "- Observed: 7 of 7 seeds failed their step",
      "- Result: pass",
      "- Artifacts: none",
      "",
    ].join("\n"),
  );
});

test("posts a correction as a new entry whose first line is Corrects <url>", () => {
  const { comments } = post([...flags, "--corrects", entryUrl]);

  expect(comments[0]?.body).toBe(
    `Corrects ${entryUrl}\n\n${entry("## Evidence: acceptance - seeded violations fail verify")}`,
  );
});

test("heads a feasibility entry so it never reads as gate evidence", () => {
  const { comments } = post([...flags, "--feasibility"]);

  expect(comments[0]?.body).toBe(
    entry("## Feasibility (not gate evidence) - seeded violations fail verify"),
  );
});

const without = (flag: string) => {
  const index = flags.indexOf(flag);
  return [...flags.slice(0, index), ...flags.slice(index + 2)];
};
const replacing = (flag: string, value: string) =>
  flags.map((arg, index) => (flags[index - 1] === flag ? value : arg));

test.each([
  {
    input: "no issue",
    args: flags.slice(1),
    message:
      "Give the issue number to post on, such as `pnpm evidence:post 75`.",
  },
  {
    input: "a missing required field",
    args: without("--observed"),
    message:
      "Missing required field: Observed. Pass --observed or a `- Observed:` template line.",
  },
  {
    input: "a missing commit",
    args: without("--commit"),
    message:
      "Missing required field: Commit. Pass --commit or a `- Commit:` template line.",
  },
  {
    input: "a short commit SHA",
    args: replacing("--commit", "0123456"),
    message:
      "Commit must be a full 40-character SHA, got `0123456`. Use `git rev-parse HEAD`.",
  },
  {
    input: "an unknown environment",
    args: replacing("--environment", "laptop"),
    message:
      "Environment must be one of local, CI, preview, staging, production, got `laptop`.",
  },
  {
    input: "an unknown result",
    args: replacing("--result", "ok"),
    message: "Result must be one of pass, fail, blocked, got `ok`.",
  },
  {
    input: "a malformed date",
    args: [...flags, "--date", "20 Dec 2026"],
    message: "Date must be YYYY-MM-DD, got `20 Dec 2026`.",
  },
  {
    input: "an unknown gate",
    args: [...flags, "--gate", "Z9", "--item", "1"],
    message:
      "Unknown gate `Z9`. Gates: T1, P1, L1, B1, A1, N1, N2, R1, W1, U1, O1.",
  },
  {
    input: "a gate without an item",
    args: [...flags, "--gate", "O1"],
    message:
      "--gate needs --item <n>, the gate's required-evidence item the entry covers.",
  },
  {
    input: "an item without a gate",
    args: [...flags, "--item", "2"],
    message: "--item and --record need --gate <G>.",
  },
  {
    input: "P1 without a record issue",
    args: [...flags, "--gate", "P1", "--item", "1"],
    message:
      "P1 has several record issues: pass --record with one of #29, #30, #31.",
  },
  {
    input: "a record issue of another gate",
    args: [...flags, "--gate", "O1", "--item", "1", "--record", "65"],
    message: "#65 is not a record issue of O1. Its record issue: #66.",
  },
  {
    input: "feasibility with a gate",
    args: [...flags, "--feasibility", "--gate", "O1", "--item", "1"],
    message:
      "A feasibility entry never counts toward a gate: drop --gate or --feasibility.",
  },
  {
    input: "a correction of a non-comment URL",
    args: [
      ...flags,
      "--corrects",
      "https://github.com/BraveHeart-tex/Bloom/issues/75",
    ],
    message:
      "--corrects needs the corrected entry's comment URL, such as https://github.com/<owner>/<repo>/issues/<n>#issuecomment-<id>.",
  },
  {
    input: "a token",
    args: replacing(
      "--observed",
      "used ghp_abcdefghijklmnopqrstuvwxyz0123456789",
    ),
    message:
      "Observed looks like it holds a token or key. The content rule in docs/agents/evidence.md forbids posting it.",
  },
  {
    input: "a real email address",
    args: replacing("--who", "someone@gmail.com"),
    message:
      "Who holds an email address outside the reserved test domains. The content rule in docs/agents/evidence.md forbids posting it.",
  },
])("refuses $input and posts nothing", ({ args, message }) => {
  const { outcome, comments } = post(args);

  expect(outcome).toEqual({ status: 1, stderr: message });
  expect(comments).toEqual([]);
});

test("accepts a designated test account on a reserved domain", () => {
  const { outcome } = post(replacing("--who", "test-account-a@example.com"));

  expect(outcome.status).toBe(0);
});

test("refuses a template line that names no entry field", () => {
  const { outcome, comments } = post(["75", "--from", "entry.md"], {
    "entry.md": "- Title: from the template\n- Notes: extra\n",
  });

  expect(outcome).toEqual({
    status: 1,
    stderr:
      "entry.md: unknown field `Notes`. Fields: Title, Commit, Date, Who, Environment, Device, Covers, Steps, Expected, Observed, Result, Artifacts.",
  });
  expect(comments).toEqual([]);
});

test("names the posted entry when its gate record link fails, so a retry does not post it twice", () => {
  const fake = fakeRunner([
    ["gh issue comment 75", `${entryUrl}\n`],
    ["gh issue comment 66", new Error("gh issue comment failed: HTTP 502")],
  ]);

  const outcome = postEvidence([...flags, "--gate", "O1", "--item", "2"], {
    runner: fake.runner,
    today: () => new Date("2026-12-20T12:00:00Z"),
    readFile: () => "",
  });

  expect(outcome).toEqual({
    status: 1,
    stderr: `Posted ${entryUrl} but not its gate record link: gh issue comment failed: HTTP 502\nPost the link by hand on #66: O1 evidence, item 2: ${entryUrl}`,
  });
});
