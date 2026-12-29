import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { readFrames } from "./lib/frames.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const html = "<p>Synthetic frame</p>";
const sha256 = createHash("sha256").update(html).digest("hex");
const id = "253·C-Sign-in-4-offline";

const setup = {
  Frame: id,
  Proof: "Visual review",
  Account: "none",
  Session: "signed-out",
  Connection: "online",
  URL: "`/`",
  Data: "none",
  Action: 'go offline; tap "Continue with Google"',
  "Known differences": "none",
};

const table = (rows: readonly Readonly<Record<string, string>>[]) => {
  const columns = Object.keys(rows[0] ?? {});
  return [
    columns,
    columns.map(() => "---"),
    ...rows.map((row) => columns.map((column) => row[column] ?? "")),
  ]
    .map((cells) => `| ${cells.join(" | ")} |`)
    .join("\n");
};

function read(
  rows: readonly Readonly<Record<string, string>>[],
  { file = html, approved = sha256 } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), "bloom-frames-test-"));
  onTestFinished(() => {
    rmSync(dir, { recursive: true });
  });
  writeFileSync(join(dir, "C-Sign-in-4-offline.dc.html"), file);
  const design = table([{ Frame: id, Shows: "Offline", "SHA-256": approved }]);
  const { runner, calls } = fakeRunner([
    [
      "issue view 254 ",
      JSON.stringify({ body: `## Frames\n\n${table(rows)}\n` }),
    ],
    [
      "issue view 253 ",
      JSON.stringify({ body: `## Approved design\n\n${design}\n` }),
    ],
  ]);
  return { frames: () => readFrames("254", dir, runner), calls };
}

test("reads each row's state, its Action steps and its approved frame", () => {
  expect(read([setup]).frames()).toEqual([
    {
      id,
      stem: "C-Sign-in-4-offline",
      html,
      account: "none",
      session: "signed-out",
      connection: "online",
      url: "/",
      data: { periods: [], failsSave: false },
      steps: [
        { kind: "go offline" },
        { kind: "tap", name: "Continue with Google" },
      ],
    },
  ]);
});

test("a semicolon inside an accessible name does not end the step", () => {
  const [frame] = read([
    {
      ...setup,
      Action: 'tap "Sign out; keep data"; go online; wait 1 second',
    },
  ]).frames();

  expect(frame?.steps).toEqual([
    { kind: "tap", name: "Sign out; keep data" },
    { kind: "go online" },
    { kind: "wait 1 second" },
  ]);
});

test("a frame file that differs from the approved one stops the run", () => {
  expect(
    read([setup], { file: "<p>Edited after approval</p>" }).frames,
  ).toThrow(
    `The file of the frame ${id} is not the approved one: its SHA-256 is `,
  );
});

test("a frame with no file or no approved hash stops the run", () => {
  const other = "253·C-Access-removed";

  expect(read([{ ...setup, Frame: other }]).frames).toThrow(
    `The frame ${other} has no SHA-256 in the ## Approved design table of #253.`,
  );
  expect(read([setup], { approved: "" }).frames).toThrow(
    `The frame ${id} has no SHA-256`,
  );
});

test("a table in the old format is refused, naming the frame and the fields", () => {
  const { frames, calls } = read([
    { Frame: id, Proof: "Visual review", "State setup": "offline" },
  ]);

  expect(frames).toThrow(
    `The frame ${id} is in a table without the columns Account, Session, Connection, URL, Data, Action, Known differences`,
  );
  expect(calls).toHaveLength(1);
});

test.each([
  ["Session", "", "has no Session; write signed-in, signed-out or revoked."],
  [
    "Data",
    "two eligible cycles",
    'has the Data "two eligible cycles", which this command cannot set up; docs/agents/design-canvas.md, Frame check, lists what it can.',
  ],
  [
    "Action",
    'go offline; swipe "Today"',
    'has the Action step "swipe "Today"", which this command cannot run; it runs go offline, go online, wait 1 second and tap "<accessible name>".',
  ],
  [
    "Action",
    "go offline;",
    'has the Action step "", which this command cannot run; it runs go offline, go online, wait 1 second and tap "<accessible name>".',
  ],
])("a row whose %s is %j is refused before any hash", (column, value, why) => {
  const { frames, calls } = read([{ ...setup, [column]: value }]);

  expect(frames).toThrow(`The frame ${id} ${why}`);
  expect(calls).toHaveLength(1);
});

test.each([
  [
    "one period from December 19, 2026, last day unknown; today is December 22, 2026",
    {
      periods: [{ start: "2026-12-19" }],
      today: "2026-12-22",
      failsSave: false,
    },
  ],
  [
    "one period November 28 to December 2, 2026; today is December 19, 2026; the save fails",
    {
      periods: [{ start: "2026-11-28", end: "2026-12-02" }],
      today: "2026-12-19",
      failsSave: true,
    },
  ],
  [
    "today is December 22, 2026; the save fails once Light is saved",
    {
      periods: [],
      today: "2026-12-22",
      failsSave: false,
      failsSaveAfter: "Light",
    },
  ],
  [
    "the account does not finish opening",
    { periods: [], failsSave: false, stallsOpening: true },
  ],
  [
    "the save does not finish",
    { periods: [], failsSave: false, stallsSave: true },
  ],
  [
    "the history does not finish reading",
    { periods: [], failsSave: false, stallsHistory: true },
  ],
  [
    "one period from December 4, 2026, last day unknown; today is December 23, 2026; a period from December 19 is recorded in another tab once the sheet is open",
    {
      periods: [{ start: "2026-12-04" }],
      today: "2026-12-23",
      recordedElsewhere: "2026-12-19",
      failsSave: false,
    },
  ],
  [
    "one period December 4 to 8, 2026; today is December 22, 2026; the delete fails",
    {
      periods: [{ start: "2026-12-04", end: "2026-12-08" }],
      today: "2026-12-22",
      failsSave: false,
      failsDelete: true,
    },
  ],
  [
    "one period November 20 to 24, 2026",
    { periods: [{ start: "2026-11-20", end: "2026-11-24" }], failsSave: false },
  ],
  [
    "today is December 22, 2026; December 5, 6, 11 and 15 have Calm logged; December 10 has Spotting noticed and Calm logged",
    {
      periods: [],
      today: "2026-12-22",
      logged: [
        { date: "2026-12-05", answers: ["Calm"] },
        { date: "2026-12-06", answers: ["Calm"] },
        { date: "2026-12-11", answers: ["Calm"] },
        { date: "2026-12-15", answers: ["Calm"] },
        { date: "2026-12-10", answers: ["Spotting noticed", "Calm"] },
      ],
      failsSave: false,
    },
  ],
  [
    "today is December 22, 2026; December 5 changes in another tab once Headache is saved",
    { dayChangedElsewhere: { date: "2026-12-05", after: "Headache" } },
  ],
  [
    "today is December 22, 2026; December 5 has every field logged",
    { logged: [{ date: "2026-12-05", answers: ["every field"] }] },
  ],
])("reads the Data %j", (data, expected) => {
  expect(read([{ ...setup, Data: data }]).frames()).toMatchObject([
    { data: expected },
  ]);
});

test.each([
  "today is June 31, 2026",
  "one period from December 45, 2026, last day unknown",
  "one period November 20 to 31, 2026",
  "today is December 22, 2026; December 5 and 32 have Calm logged",
])("a date that does not exist is refused: %j", (data) => {
  expect(read([{ ...setup, Data: data }]).frames).toThrow(
    `The frame ${id} has the Data "${data}", which this command cannot set up`,
  );
});

test("every refused row is named", () => {
  expect(
    read([
      { ...setup, Data: "a year" },
      { ...setup, Account: "" },
    ]).frames,
  ).toThrow(
    new RegExp(
      `The frame ${id} has the Data "a year".*\\nThe frame ${id} has no Account`,
    ),
  );
});

test("a ticket without a frame row, or a row without a frame ID, is refused", () => {
  const { runner } = fakeRunner([
    ["issue view 7 ", JSON.stringify({ body: "## Read\n- Nothing" })],
  ]);

  expect(() => readFrames("7", tmpdir(), runner)).toThrow(
    "#7 has no frame in a table under ## Frames.",
  );
  expect(read([{ ...setup, Frame: "Sign in" }]).frames).toThrow(
    'The row "Sign in" under ## Frames names no frame ID.',
  );
});
