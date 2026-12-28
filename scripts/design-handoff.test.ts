import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { designHandoff, paperwork } from "./design-handoff.ts";
import { buildEntry, readTemplate } from "./evidence-post.ts";
import { sections, tables } from "./lib/ticket.ts";
import { lintTicket } from "./ticket-lint.ts";

const base = "a".repeat(40);
const approval = "b".repeat(40);
const today = "7·A-Today-empty";
const settings = "7·A-Settings-offline";

const frame = (id: string) => ({
  id,
  sha256: "not applicable",
  shows: `${id} with "Log | save"`,
  nonColorCue: `the words "${id}"`,
  supersedes: "none",
  setup: {
    account: "open",
    session: "signed-in",
    connection: "online",
    url: "/",
    data: "none",
    action: 'tap "Sign out"',
  },
  knownDifferences: "none" as string | string[],
});

const complete = () => ({
  designTicket: "7",
  baseCommit: base,
  u1Item: "2",
  direction: {
    letter: "A",
    name: "Calm",
    compared: ['A "Calm"', 'B "Dense"'],
    reviewRounds: "2",
  },
  approval: {
    statement: "I approve the page,\n- Commit: and its tokens",
    date: "2026-12-01",
    source: {
      kind: "commit",
      version: approval,
      url: `https://github.com/BraveHeart-tex/Bloom/commit/${approval}`,
      approvedPage: "https://github.com/BraveHeart-tex/Bloom/pull/9",
    },
  },
  checks: {
    render: "every frame, exit 0",
    screenshots: "all opened, nothing clipped",
    contrast: ["ink on paper 7.10:1, needs 4.5:1"],
    notVerified: ["a real device"],
  },
  frames: [
    { ...frame(today), supersedes: "3·B-Today-empty" },
    { ...frame(settings), knownDifferences: ["62 px higher", "no tab bar"] },
  ],
  sharedInEveryFrame: "the tab bar",
  tokenDecisions: [
    {
      value: "13px",
      decision: "moved to `text-sm`",
      frames: [today],
    },
    {
      value: "#123456",
      decision: "new token `ink-soft` #123456",
      frames: [settings],
    },
  ],
  decisions: [
    { decision: "short title", copy: "Today", rule: "docs/spec/ui.md, Today" },
  ],
  dataNeeds: "none",
  buildTickets: [
    { ticket: "20", frames: [today] },
    { ticket: 21, frames: [settings] },
  ],
  openQuestions: ["who owns the icon (#21)"],
});

const registry = `export const tickets = { 7: { frames: {
  "${today}": TodayEmpty,
  "${settings}": SettingsOffline,
} } };`;

const generate = (handoff = complete()) => paperwork("7", handoff, registry);
const read = (name: string, handoff = complete()) =>
  generate(handoff).get(name) ?? "";

function labWith(handoff: object) {
  const root = mkdtempSync(join(tmpdir(), "bloom-design-handoff-test-"));
  onTestFinished(() => {
    rmSync(root, { recursive: true });
  });
  const lab = join(root, "apps/web/lab");
  mkdirSync(join(lab, "7"), { recursive: true });
  writeFileSync(join(lab, "registry.ts"), registry);
  writeFileSync(join(lab, "7/handoff.json"), JSON.stringify(handoff));
  return root;
}

test("the approval entry names the approval commit, each frame's cue and each token decision", () => {
  const fields = readTemplate("approval", read("approval-entry.md"));
  const entry = buildEntry(fields, new Date());
  expect(fields.Commit).toBe(base);
  expect(fields.Artifacts).toContain(approval);
  expect(fields.Covers).toBe("#7 approval of direction A; U1 item 2");
  for (const text of [
    `[x] ${today}: the words "${today}"`,
    `[x] ${settings}: the words "${settings}"`,
    `13px: moved to \`text-sm\` (${today})`,
    `#123456: new token \`ink-soft\` #123456 (${settings})`,
    "ink on paper 7.10:1",
    'short title; copy: "Today"; rule: docs/spec/ui.md, Today',
    "a real device",
    "who owns the icon (#21)",
    "2026-12-01",
  ])
    expect(entry).toContain(text);
});

test("the approved design table lists each frame and what it shows", () => {
  const found = sections(read("approved-design.md")).found[0];
  expect(found?.name).toBe("Approved design");
  expect(tables(found?.lines ?? [])[0]?.slice(2)).toEqual([
    [today, `${today} with "Log \\| save"; supersedes 3·B-Today-empty`],
    [settings, `${settings} with "Log \\| save"`],
  ]);
});

const ticketWith = (
  frames: string,
  id: string,
) => `**Area:** UI · **Executor:** coding agent
**Traceability:** #7

## What to build
The screen.

## Read
- \`DESIGN.md\`

${frames}
## Preserve
- The copy.

## Acceptance criteria
- [ ] ${id} is built - Evidence: new app test.

## Out of scope
- Other screens.

## Escalate when
- The frame cannot be built.
`;

test("each build ticket gets a Frames section that ticket:lint accepts", () => {
  expect([...generate().keys()]).toEqual([
    "approval-entry.md",
    "approved-design.md",
    "frames-20.md",
    "frames-21.md",
  ]);
  expect(lintTicket(ticketWith(read("frames-20.md"), today))).toEqual([]);
  expect(lintTicket(ticketWith(read("frames-21.md"), settings))).toEqual([]);
  expect(read("frames-20.md")).not.toContain(settings);
  expect(read("frames-21.md")).toContain("62 px higher; no tab bar");
});

test("refuses a state setup value that ticket:lint does not allow", () => {
  const handoff = complete();
  const slow = frame(today);
  slow.setup.connection = "slow";
  handoff.frames = [slow, frame(settings)];
  expect(() => generate(handoff)).toThrow(
    `The frame ${today} has the unknown Connection "slow"`,
  );
});

test("refuses by name a frame that is not in the registry", () => {
  const handoff = complete();
  handoff.frames.push(frame("7·A-Today-lost"));
  handoff.buildTickets.push({ ticket: "22", frames: ["7·A-Today-lost"] });
  expect(() => generate(handoff)).toThrow(
    "The frame 7·A-Today-lost is not in apps/web/lab/registry.ts.",
  );
});

test("refuses by name a frame with no build ticket, with two, or unknown to the file", () => {
  const handoff = complete();
  handoff.buildTickets = [
    { ticket: "20", frames: [today, "7·A-Today-lost"] },
    { ticket: 21, frames: [today] },
  ];
  expect(() => generate(handoff)).toThrow(
    [
      `The frame ${today} is owned by #20 and #21; give it one build ticket.`,
      `The frame ${settings} is owned by no build ticket.`,
      "The frame 7·A-Today-lost of build ticket #20 is not under frames.",
    ].join("\n"),
  );
});

test("writes the files outside the repository and prints their paths (runs jq)", async () => {
  const {
    status,
    stdout = "",
    stderr,
  } = await designHandoff(["7"], labWith(complete()));
  expect(stderr).toBeUndefined();
  expect(status).toBe(0);
  const files = stdout.split("\n");
  onTestFinished(() => {
    rmSync(join(files[0] ?? "", ".."), { recursive: true });
  });
  expect(files.map((file) => readFileSync(file, "utf8"))).toEqual([
    ...generate().values(),
  ]);
});

const withSource = (source: object) => {
  const handoff = complete();
  return {
    ...handoff,
    approval: {
      ...handoff.approval,
      source: { ...handoff.approval.source, ...source },
    },
  };
};
const withDecision = (decision: string) => ({
  ...complete(),
  tokenDecisions: [{ value: "13px", decision, frames: [today] }],
});

test.each([
  [
    "no approval commit",
    withSource({ version: "" }),
    "approval.source.version",
  ],
  ["a canvas source", withSource({ kind: "canvas" }), "sha256"],
  [
    "a placeholder",
    withDecision("{{moved or new}}"),
    "tokenDecisions[0].decision",
  ],
  ["an undecided value", withDecision("TBD"), "tokenDecisions[0].decision"],
  [
    "an undecided value with a note",
    withDecision("TBD - ask the product owner"),
    "tokenDecisions[0].decision",
  ],
  ["another ticket's file", { ...complete(), designTicket: "8" }, "#8"],
])("refuses a file with %s (runs jq)", async (_, handoff, problem) => {
  const outcome = await designHandoff(["7"], labWith(handoff));
  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(problem);
});

test("refuses a canvas source whose hashes are complete", () => {
  const handoff = complete();
  handoff.approval.source.kind = "canvas";
  expect(() => generate(handoff)).toThrow(
    "approval.source.kind is canvas; this command needs a lab design's approval commit.",
  );
});
