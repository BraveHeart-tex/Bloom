import { expect, test } from "vitest";
import { lintParent, lintTicket } from "./ticket-lint.ts";

const ticket20 = `**Plan key:** B07 · **Area:** Domain and local data · **Executor:** coding agent
**Traceability:** Stories 26, 27, 33, 34, 34a, 36, 37, 38, 39, 40, 41, 47, 50, 51, 52, 53; implements A1.2, A2.2, A3.1, A3.1a, A3.2, A3.3; gate evidence L1, B1; standards ES13, ES15
Blocking relationships are set as native issue dependencies.

## What to build
Pure domain types and validators for every record in the spec: period (end >= start, overlap rule incl. unknown-end and shared-start cases, conflict naming the other period), daily observation fields (flow, three-state spotting, symptom presence with optional intensity, mood set, energy, discharge with exclusive None noticed / Not sure; empty observation means delete), encounter (Solo/Partnered, orgasm Yes/No/Unsure, schema-versioned protection-method vocabulary with exclusive No method used), incomplete history gap anchoring rules, settings/context values, and the cycle-length definition. Boundary schemas for commands, imports and migrations are built on these validators, so one definition rejects bad input everywhere.

## Read
- \`docs/spec/README.md\` - Domain records and invariants; Testing Decisions > Required properties (Selection rules, Period invariants)
- \`GLOSSARY.md\`

## Preserve
- Omitted is distinct from every explicit answer (No flow, No spotting noticed, None noticed, Not sure, No method used, orgasm No/Unsure). No auto-merge/split, no inferred periods, a later period never sets an earlier end. Glossary names in code.

## Acceptance criteria
- [ ] A2.2 (domain): end before start is \`invalid\`; overlap returns \`conflict\` naming the other period(s), for every overlap shape in the spec rule.
- [ ] A3.1, A3.1a, A3.2, A3.3 (domain): approved values only; spotting three states coexist with every flow; mixed exclusive discharge sets and mixed No method used sets are rejected; blank vs explicit preserved.
- [ ] Property tests for selection rules and period invariants.

## Verification evidence
- Vitest + fast-check output.

## Out of scope
- Persistence and commands (#25); Insights summaries (#40); prediction (#41).

## Escalate when
- An invariant in the spec cannot be expressed without contradicting another (e.g. overlap vs gap anchoring).

---
Inherits the Definition of Done and product-owner decisions in #1.`;

test("passes a current Bloom ticket body", () => {
  expect(lintTicket(ticket20)).toEqual([]);
});

const without = (text: string) => ticket20.replace(text, "");

test("requires the Area and Executor header and the Traceability line", () => {
  expect(lintTicket(without(" · **Executor:** coding agent"))).toEqual([
    "The header needs an **Area:** and an **Executor:** line before the first section.",
  ]);
  expect(lintTicket(ticket20.replace(/\*\*Traceability:\*\*.*/, ""))).toEqual([
    "The header needs a **Traceability:** line before the first section.",
  ]);
});

test("requires every template section once, nonempty, and no unknown section", () => {
  const body = ticket20
    .replace(/## Read\n(?:- .*\n)+/, "")
    .replace(/(## Preserve\n)- .*\n/, "$1\n")
    .replace("## Out of scope", "## Notes")
    .concat("\n\n## What to build\nAgain.");

  expect(lintTicket(body)).toEqual([
    "The section ## What to build appears more than once.",
    "The section ## Notes is not part of the ticket template.",
    "The ticket needs a ## Read section.",
    "The section ## Preserve is empty.",
  ]);
});

const criteria = (lines: string[]) =>
  ticket20.replace(
    /(## Acceptance criteria\n)(?:- .*\n)+/,
    `$1${lines.join("\n")}\n`,
  );

test("needs 1-8 acceptance criteria, each a checkbox", () => {
  const nine = Array.from(
    { length: 9 },
    (_, i) => `- [ ] Outcome ${String(i)}.`,
  );

  expect(lintTicket(criteria(["- [x] Done.", "  continued."]))).toEqual([]);
  expect(lintTicket(criteria(nine))).toEqual([
    "The ticket has 9 acceptance criteria; the limit is 8, so split it.",
  ]);
  expect(lintTicket(criteria(["- Outcome.", "Note."]))).toEqual([
    'Acceptance criterion "- Outcome." is not a "- [ ]" checkbox.',
    'Acceptance criterion "Note." is not a "- [ ]" checkbox.',
    'The ticket needs at least one "- [ ]" acceptance criterion.',
  ]);
});

test.each([
  "- [ ] Commit with `git commit --no-verify` when the hook is slow.",
  "- [ ] Force-push the rebased branch to main.",
  "- [ ] Run `git push --force` once the fix lands.",
  "- [ ] Push the branch without `pnpm check:quick`.",
  "- [ ] Push the branch, skipping pnpm check:quick.",
  "- [ ] Land the change without a green `Merge check`.",
])("refuses a criterion that names a gate bypass: %s", (line) => {
  expect(lintTicket(criteria([line]))).toEqual([
    `Acceptance criterion "${line}" names a gate bypass; a push needs a green \`pnpm check:quick\` and a merge a green \`Merge check\`, without --no-verify or a force push.`,
  ]);
});

test.each([
  "- [ ] `commit:check` rejects a push made with `--no-verify`.",
  "- [ ] The recipe refuses to force push.",
  "- [ ] A PR without a green `Merge check` is refused by the queue.",
  "- [ ] A push succeeds without a local `pnpm verify`.",
])("passes a criterion that names no bypass: %s", (line) => {
  expect(lintTicket(criteria([line]))).toEqual([]);
});

test("a gate rule in Preserve is not a done-definition", () => {
  const body = ticket20.replace(
    "Glossary names in code.",
    "No `--no-verify`, no force push, no push without a green `pnpm check:quick`.",
  );

  expect(lintTicket(body)).toEqual([]);
});

test.each([
  ["Closes #12", "Closes #12"],
  ["fixed: #3", "fixed: #3"],
  ["Resolves BraveHeart-tex/Bloom#9", "Resolves BraveHeart-tex/Bloom#9"],
  [
    "close https://github.com/BraveHeart-tex/Bloom/issues/4",
    "close https://github.com/BraveHeart-tex/Bloom/issues/4",
  ],
])("refuses the closing keyword in %j", (text, match) => {
  const body = ticket20.replace("Glossary names in code.", `${text}.`);

  expect(lintTicket(body)).toEqual([
    `The body uses the closing keyword "${match}"; name the issue without close, fix or resolve.`,
  ]);
});

test("ignores headings inside code fences", () => {
  const body = ticket20.replace(
    "- Vitest + fast-check output.",
    "```md\n## Example\n```",
  );

  expect(lintTicket(body)).toEqual([]);
});

const buildTicket = (frames: string, criterion: string) =>
  criteria([criterion]).replace(
    "## Verification evidence",
    `## Frames\n${frames}\n\n## Verification evidence`,
  );

const framesTable = [
  "| Frame | Proof | State setup |",
  "| --- | --- | --- |",
  "| 15·A-Today-1-no-history | Today journey | empty history |",
  "| 15·A-Today-3-window | Today journey | three periods |",
].join("\n");

test("accepts the Approved design and Frames sections", () => {
  const designTicket = ticket20.replace(
    "## Out of scope",
    "## Approved design\n| Frame | Shows |\n| --- | --- |\n| 15·A-Settings | Settings |\n\n## Out of scope",
  );

  expect(lintTicket(designTicket)).toEqual([]);
  expect(
    lintTicket(
      buildTicket(
        framesTable,
        "- [ ] Today shows the empty and window states (15·A-Today-1-no-history, 15·A-Today-3-window).",
      ),
    ),
  ).toEqual([]);
});

test("rejects approved frames or concepts mentioned without a frame ID", () => {
  const body = ticket20.replace(
    "- `GLOSSARY.md`",
    "- `GLOSSARY.md`\n- Apply the approved concepts from #15.",
  );

  expect(lintTicket(body)).toEqual([
    'The body mentions "approved concepts" without a frame ID; cite each frame as <issue>·<frame>, such as 15·A-Today-3-window.',
  ]);
  expect(
    lintTicket(body.replace("from #15.", "from #15 (15·A-Calendar).")),
  ).toEqual([]);
});

test("rejects a Frames entry that no acceptance criterion cites", () => {
  expect(
    lintTicket(
      buildTicket(
        framesTable,
        "- [ ] Today shows the empty state (15·A-Today-1-no-history).",
      ),
    ),
  ).toEqual([
    "The frame 15·A-Today-3-window under ## Frames is cited by no acceptance criterion; name it in the criterion that proves it.",
  ]);
  expect(
    lintTicket(buildTicket("| Frame | Proof |", "- [ ] Today renders.")),
  ).toEqual(["The section ## Frames names no frame ID."]);
});

const stateColumns = [
  "Frame",
  "Proof",
  "Account",
  "Session",
  "Connection",
  "URL",
  "Data",
  "Action",
  "Known differences",
];
const refusedRow = [
  "253·C-Today-sign-in-again-refused",
  "Visual review",
  "open",
  "signed-out",
  "online",
  "`/?sign-in=refused`",
  "two eligible cycles",
  "none",
  "content sits 62 px higher in a Safari tab",
];
const tableRow = (cells: readonly string[]) => `| ${cells.join(" | ")} |`;
const stateTable = (columns: readonly string[], row: readonly string[]) =>
  [columns, columns.map(() => "---"), row].map(tableRow).join("\n");
const refusedCriterion =
  "- [ ] Today shows the refusal (253·C-Today-sign-in-again-refused).";

test("accepts a Frames table with the state setup columns", () => {
  expect(
    lintTicket(
      buildTicket(stateTable(stateColumns, refusedRow), refusedCriterion),
    ),
  ).toEqual([]);
});

test("accepts a Frames table in the old format whatever its State setup says", () => {
  const table = stateTable(
    ["Frame", "Proof", "State setup"],
    ["253·C-Today-sign-in-again-refused", "Visual review", ""],
  );

  expect(lintTicket(buildTicket(table, refusedCriterion))).toEqual([]);
});

test.each([
  ["Account", "", "has no Account; write none, open or revoked."],
  [
    "Account",
    "closed",
    'has the unknown Account "closed"; write none, open or revoked.',
  ],
  [
    "Session",
    "expired",
    'has the unknown Session "expired"; write signed-in, signed-out or revoked.',
  ],
  [
    "Connection",
    "Offline",
    'has the unknown Connection "Offline"; write online or offline.',
  ],
  [
    "URL",
    "?sign-in=failed",
    'has the unknown URL "?sign-in=failed"; write a path starting with /, such as /?sign-in=failed.',
  ],
  [
    "URL",
    "//example.com",
    'has the unknown URL "//example.com"; write a path starting with /, such as /?sign-in=failed.',
  ],
  [
    "Data",
    "-",
    "has no Data; write none, or the synthetic history, reference date and settings.",
  ],
  [
    "Action",
    "",
    "has no Action; write none, or the steps that reach the state.",
  ],
  [
    "Known differences",
    "",
    "has no Known differences; write none, or each accepted difference from the app.",
  ],
])("rejects a frame row whose %s is %j", (column, value, problem) => {
  const row = refusedRow.map((cell, index) =>
    stateColumns[index] === column ? value : cell,
  );

  expect(
    lintTicket(buildTicket(stateTable(stateColumns, row), refusedCriterion)),
  ).toEqual([`The frame 253·C-Today-sign-in-again-refused ${problem}`]);
});

test("rejects a frame row that ends before the last column", () => {
  expect(
    lintTicket(
      buildTicket(
        stateTable(stateColumns, refusedRow.slice(0, -1)),
        refusedCriterion,
      ),
    ),
  ).toEqual([
    "The frame 253·C-Today-sign-in-again-refused has no Known differences; write none, or each accepted difference from the app.",
  ]);
});

test("rejects a Frames table in neither the old nor the new format", () => {
  const misspelled = stateColumns.map((column) =>
    column === "Session" ? "Sesion" : column,
  );
  const lacks = (columns: string) =>
    `A table under ## Frames lacks the columns ${columns}; use the Frames template in .agents/skills/design-ticket/templates/frames.md.`;

  expect(
    lintTicket(
      buildTicket(stateTable(misspelled, refusedRow), refusedCriterion),
    ),
  ).toEqual([lacks("Session")]);
  expect(
    lintTicket(
      buildTicket(
        `${framesTable}\n\n${stateTable(["Frame", "Proof"], refusedRow.slice(0, 2))}`,
        `${refusedCriterion}\n- [ ] Today (15·A-Today-1-no-history, 15·A-Today-3-window).`,
      ),
    ),
  ).toEqual([
    lacks("Account, Session, Connection, URL, Data, Action, Known differences"),
  ]);
  expect(
    lintTicket(
      buildTicket("- 253·C-Today-sign-in-again-refused", refusedCriterion),
    ),
  ).toEqual(["The section ## Frames has no table."]);
});

test("rejects a frame listed outside the rows of a new-format table", () => {
  const unlisted =
    "The frame 253·C-Access-removed under ## Frames is in no table row; give it a row with its state setup.";
  const criterion = `${refusedCriterion}\n- [ ] Access has ended (253·C-Access-removed).`;
  const filled = stateTable(stateColumns, refusedRow);
  const headerOnly = filled.split("\n").slice(0, 2).join("\n");

  expect(
    lintTicket(buildTicket(`${filled}\n\n- 253·C-Access-removed`, criterion)),
  ).toEqual([unlisted]);
  expect(
    lintTicket(
      buildTicket(
        `${headerOnly}\n\n- 253·C-Access-removed`,
        "- [ ] Access has ended (253·C-Access-removed).",
      ),
    ),
  ).toEqual([unlisted]);
  expect(
    lintTicket(
      buildTicket(
        `${framesTable}\n\n- 253·C-Access-removed`,
        "- [ ] Today and access (15·A-Today-1-no-history, 15·A-Today-3-window, 253·C-Access-removed).",
      ),
    ),
  ).toEqual([]);
});

test("rejects unfilled placeholders outside code fences", () => {
  const body = ticket20
    .replace("Persistence and commands (#25)", "Persistence (#A) and {{store}}")
    .concat("\n\n```\n#B {{fenced}}\n```\nC# code and #FFF colors stay.");

  expect(lintTicket(body)).toEqual([
    'The body has the unfilled placeholder "#A"; replace it with the issue number.',
    'The body has the unfilled placeholder "{{store}}"; replace it with the issue number.',
  ]);
});

test("rejects a doubled hash before an issue number outside code fences", () => {
  const body = ticket20
    .replace("commands (#25)", "commands (##25, ##25)")
    .concat("\n\n```\n##254\n```\n## 2 screens");

  const problem =
    'The body has the broken issue link "##25"; write it with one #.';
  expect(lintTicket(body)).toContain(problem);
  expect(lintTicket(body).filter((text) => text.includes("##25"))).toEqual([
    problem,
  ]);
  expect(lintParent(parent.replace("#92", "##92"))).toEqual([
    'The body has the broken issue link "##92"; write it with one #.',
  ]);
});

const parent = `**Area:** Foundation and delivery · **Executor:** coding agents per slice
**Traceability:** reverses ADR 0008

Tracking parent.

## Slices

| Slice | Blocked by |
| --- | --- |
| #92 Merge check | - |

## Acceptance criteria

- [ ] All sub-issues are closed.`;

test("passes a tracking parent body", () => {
  expect(lintParent(parent)).toEqual([]);
});

test("rejects a parent with a missing header, extra criteria or a placeholder", () => {
  const body = parent
    .replace(/\*\*Traceability:\*\*.*/, "")
    .replace("#92 Merge", "#A Merge")
    .concat("\n- [ ] The README lists them.");

  expect(lintParent(body)).toEqual([
    "The header needs a **Traceability:** line before the first section.",
    'A parent needs one ## Acceptance criteria section with exactly one "- [ ]" criterion.',
    'The body has the unfilled placeholder "#A"; replace it with the issue number.',
  ]);
  expect(
    lintParent(parent.replace("All sub-issues are closed.", "It ships.")),
  ).toEqual([
    'The parent criterion states that its sub-issues are closed, such as "- [ ] All sub-issues are closed."',
  ]);
});
