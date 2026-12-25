import { readFileSync } from "node:fs";
import { failed, runCli, type Outcome } from "./lib/cli.ts";

export const usage = `Usage: pnpm ticket:lint [--parent] <body file>

Checks a Bloom ticket body against the ticket template and prints each problem as a sentence.
Exits 0 when it finds none. --parent checks a tracking parent instead: the same header, exactly
one criterion that its sub-issues are closed, and no closing keyword. Both refuse an unfilled
placeholder such as {{key}} or #A, and ## followed by a digit, which does not link, outside code
fences. Area map issues are not linted. Rules: docs/agents/issue-tracker.md, under Ticket
template; frame citations: docs/agents/design.md, under Citations.`;

const required = [
  "What to build",
  "Read",
  "Preserve",
  "Acceptance criteria",
  "Escalate when",
];
const optional = [
  "Out of scope",
  "Verification evidence",
  "Evidence to collect",
  "Gate status",
  "Approved design",
  "Frames",
];

function sections(body: string) {
  const found: { name: string; lines: string[] }[] = [];
  const preamble: string[] = [];
  const prose: string[] = [];
  let fenced = false;
  for (const line of body.split(/\r\n|\n|\r/)) {
    const fence = /^\s*(?:```|~~~)/.test(line);
    if (fence) fenced = !fenced;
    if (!fenced && !fence) prose.push(line);
    const heading = fenced ? null : /^## +(.+?)\s*$/.exec(line);
    if (heading?.[1]) found.push({ name: heading[1], lines: [] });
    else (found.at(-1)?.lines ?? preamble).push(line);
  }
  return { preamble, found, prose };
}

const placeholder = /\{\{[^{}\n]*\}\}|(?<![\w&/#])#[A-Z]\b/g;

function placeholderProblems(prose: readonly string[]) {
  return [...new Set(prose.join("\n").match(placeholder))].map(
    (match) =>
      `The body has the unfilled placeholder "${match}"; replace it with the issue number.`,
  );
}

function brokenLinkProblems(prose: readonly string[]) {
  return [...new Set(prose.join("\n").match(/##+\d+/g))].map(
    (match) =>
      `The body has the broken issue link "${match}"; write it with one #.`,
  );
}

function headerProblems(preamble: readonly string[]) {
  const problems: string[] = [];
  if (
    !preamble.some((line) =>
      /\*\*Area:\*\* *\S.*\*\*Executor:\*\* *\S/.test(line),
    )
  )
    problems.push(
      "The header needs an **Area:** and an **Executor:** line before the first section.",
    );
  if (!preamble.some((line) => /^\*\*Traceability:\*\* *\S/.test(line)))
    problems.push(
      "The header needs a **Traceability:** line before the first section.",
    );
  return problems;
}

function closingProblems(body: string) {
  return [...new Set(body.match(closing))].map(
    (match) =>
      `The body uses the closing keyword "${match}"; name the issue without close, fix or resolve.`,
  );
}

const maxCriteria = 8;
const checkbox = /^- \[[ xX]\] +\S/;
const gateBypass =
  /--no-verify|\bforce[- ]?push|\bpush\b[^.]*\s(?:--force|-f)\b|\b(?:without|skip(?:s|ping)?|bypass(?:es|ing)?)\b[^.]*\bpnpm verify\b/i;
const gateHolds =
  /\b(?:reject|refuse|block|fail|prevent|forbid|den(?:y|ie)|catch|stop)\w*\b/i;
const closing =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+#\d+|#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/gi;

const frameId = /\b\d+·[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*/g;
const approvedWork = /\bapproved\s+(?:U1\s+)?(?:frames?|concepts?)\b/i;

const freeText = /[\p{L}\p{N}]/u;
const stateColumns = [
  {
    name: "Account",
    valid: /^(?:none|open|revoked)$/,
    allowed: "none, open or revoked",
  },
  {
    name: "Session",
    valid: /^(?:signed-in|signed-out|revoked)$/,
    allowed: "signed-in, signed-out or revoked",
  },
  {
    name: "Connection",
    valid: /^(?:online|offline)$/,
    allowed: "online or offline",
  },
  {
    name: "URL",
    valid: /^\/(?!\/)\S*$/,
    allowed: "a path starting with /, such as /?sign-in=failed",
  },
  {
    name: "Data",
    valid: freeText,
    allowed: "none, or the synthetic history, reference date and settings",
  },
  {
    name: "Action",
    valid: freeText,
    allowed: "none, or the steps that reach the state",
  },
  {
    name: "Known differences",
    valid: freeText,
    allowed: "none, or each accepted difference from the app",
  },
];

function tables(lines: readonly string[]) {
  const found: string[][][] = [];
  let open = false;
  for (const line of lines) {
    const row = /^\s*\|(.*?)(?:(?<!\\)\|)?\s*$/.exec(line)?.[1];
    if (row !== undefined) {
      if (!open) found.push([]);
      found
        .at(-1)
        ?.push(
          row
            .split(/(?<!\\)\|/)
            .map((cell) => cell.trim().replace(/^`(.*)`$/, "$1")),
        );
    }
    open = row !== undefined;
  }
  return found;
}

const isOldFormat = ([header = []]: readonly string[][]) =>
  header.includes("State setup");

function stateProblems(table: readonly string[][]) {
  if (isOldFormat(table)) return [];
  const [header = [], ...rows] = table;
  const lacking = stateColumns.filter(({ name }) => !header.includes(name));
  if (lacking.length)
    return [
      `A table under ## Frames lacks the columns ${lacking.map(({ name }) => name).join(", ")}; use the Frames template in .agents/skills/design-ticket/templates/frames.md.`,
    ];
  return rows
    .filter((row) => !row.every((cell) => /^:?-+:?$/.test(cell)))
    .flatMap((row) => {
      const frame = row.join(" ").match(frameId)?.[0] ?? row[0] ?? "";
      return stateColumns.flatMap(({ name, valid, allowed }) => {
        const value = row[header.indexOf(name)] ?? "";
        if (valid.test(value)) return [];
        const problem = freeText.test(value)
          ? `the unknown ${name} "${value}"`
          : `no ${name}`;
        return [`The frame ${frame} has ${problem}; write ${allowed}.`];
      });
    });
}

function unlistedProblems(
  owned: ReadonlySet<string>,
  framesTables: readonly string[][][],
) {
  if (!framesTables.length || framesTables.some(isOldFormat)) return [];
  const rows = framesTables.flatMap((table) => table.slice(1));
  const listed = new Set(rows.flat().join("\n").match(frameId));
  return [...owned]
    .filter((frame) => !listed.has(frame))
    .map(
      (frame) =>
        `The frame ${frame} under ## Frames is in no table row; give it a row with its state setup.`,
    );
}

function frameProblems(
  body: string,
  found: readonly { name: string; lines: string[] }[],
) {
  const problems: string[] = [];
  const mention = approvedWork.exec(body);
  if (mention && !body.match(frameId))
    problems.push(
      `The body mentions "${mention[0]}" without a frame ID; cite each frame as <issue>·<frame>, such as 15·A-Today-3-window.`,
    );
  const linesOf = (name: string) =>
    found.find((section) => section.name === name)?.lines;
  const frames = linesOf("Frames");
  if (!frames) return problems;
  const owned = new Set(frames.join("\n").match(frameId));
  if (!owned.size)
    return [...problems, "The section ## Frames names no frame ID."];
  const framesTables = tables(frames);
  if (!framesTables.length)
    problems.push("The section ## Frames has no table.");
  problems.push(
    ...framesTables.flatMap(stateProblems),
    ...unlistedProblems(owned, framesTables),
  );
  const cited = new Set(
    linesOf("Acceptance criteria")?.join("\n").match(frameId),
  );
  for (const frame of owned)
    if (!cited.has(frame))
      problems.push(
        `The frame ${frame} under ## Frames is cited by no acceptance criterion; name it in the criterion that proves it.`,
      );
  return problems;
}

function criteriaProblems(lines: readonly string[]) {
  const problems: string[] = [];
  const top = lines.filter((line) => /^\S/.test(line));
  for (const line of top)
    if (!checkbox.test(line))
      problems.push(
        `Acceptance criterion "${line}" is not a "- [ ]" checkbox.`,
      );
  const count = top.filter((line) => checkbox.test(line)).length;
  for (const line of top)
    if (gateBypass.test(line) && !gateHolds.test(line))
      problems.push(
        `Acceptance criterion "${line}" names a gate bypass; work lands only after a green \`pnpm verify\`, without --no-verify or a force push.`,
      );
  if (!count)
    problems.push(
      'The ticket needs at least one "- [ ]" acceptance criterion.',
    );
  if (count > maxCriteria)
    problems.push(
      `The ticket has ${String(count)} acceptance criteria; the limit is ${String(maxCriteria)}, so split it.`,
    );
  return problems;
}

export function lintTicket(body: string): string[] {
  const { preamble, found, prose } = sections(body);
  const problems = headerProblems(preamble);
  const names = found.map(({ name }) => name);
  for (const name of new Set(names.filter((n, i) => names.indexOf(n) !== i)))
    problems.push(`The section ## ${name} appears more than once.`);
  for (const name of new Set(names))
    if (!required.includes(name) && !optional.includes(name))
      problems.push(
        `The section ## ${name} is not part of the ticket template.`,
      );
  for (const name of required)
    if (!names.includes(name))
      problems.push(`The ticket needs a ## ${name} section.`);
  for (const { name, lines } of found)
    if (!lines.some((line) => line.trim() && !/^\s*---+\s*$/.test(line)))
      problems.push(`The section ## ${name} is empty.`);
  const criteria = found.find(({ name }) => name === "Acceptance criteria");
  if (criteria) problems.push(...criteriaProblems(criteria.lines));
  problems.push(...frameProblems(body, found));
  problems.push(...closingProblems(body));
  problems.push(...placeholderProblems(prose));
  problems.push(...brokenLinkProblems(prose));
  return problems;
}

export function lintParent(body: string): string[] {
  const { preamble, found, prose } = sections(body);
  const problems = headerProblems(preamble);
  const criteria = found.filter(({ name }) => name === "Acceptance criteria");
  const boxes = (criteria[0]?.lines ?? []).filter((line) =>
    checkbox.test(line),
  );
  if (criteria.length !== 1 || boxes.length !== 1)
    problems.push(
      'A parent needs one ## Acceptance criteria section with exactly one "- [ ]" criterion.',
    );
  else if (!/\bsub-issues\b.*\bclosed\b/i.test(boxes[0] ?? ""))
    problems.push(
      'The parent criterion states that its sub-issues are closed, such as "- [ ] All sub-issues are closed."',
    );
  problems.push(...closingProblems(body));
  problems.push(...placeholderProblems(prose));
  problems.push(...brokenLinkProblems(prose));
  return problems;
}

function lintFile(file: string | undefined, parent: boolean): Outcome {
  try {
    if (!file) throw new Error(usage);
    const body = readFileSync(file, "utf8");
    const problems = parent ? lintParent(body) : lintTicket(body);
    return problems.length
      ? { status: 1, stderr: problems.join("\n") }
      : { status: 0 };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const parent = args[0] === "--parent";
    const [file, ...rest] = parent ? args.slice(1) : args;
    return rest.length ? failed(new Error(usage)) : lintFile(file, parent);
  });
}
