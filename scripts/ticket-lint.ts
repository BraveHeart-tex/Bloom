import { readFileSync } from "node:fs";
import { failed, runCli, type Outcome } from "./lib/cli.ts";

const usage = `Usage: pnpm ticket:lint <body file>

Checks a non-parent Bloom ticket body against the ticket template and prints each problem as a
sentence. Exits 0 when it finds none. Parent and map tickets have their own shape and are not
linted. Rules: docs/agents/issue-tracker.md, under Ticket template.`;

const required = [
  "What to build",
  "Read",
  "Preserve",
  "Acceptance criteria",
  "Escalate when",
];
/** Sections current Bloom tickets use beside the required ones. */
const optional = [
  "Out of scope",
  "Verification evidence",
  "Evidence to collect",
  "Gate status",
];

/** The `## ` sections of a ticket body in order, outside code fences, with their lines. */
function sections(body: string) {
  const found: { name: string; lines: string[] }[] = [];
  const preamble: string[] = [];
  let fenced = false;
  for (const line of body.split(/\r\n|\n|\r/)) {
    if (/^\s*(?:```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^## +(.+?)\s*$/.exec(line);
    if (heading?.[1]) found.push({ name: heading[1], lines: [] });
    else (found.at(-1)?.lines ?? preamble).push(line);
  }
  return { preamble, found };
}

const maxCriteria = 8;
const checkbox = /^- \[[ xX]\] +\S/;
/** A done-definition that skips a gate: --no-verify, a force push, or pushing without `pnpm verify`. */
const gateBypass =
  /--no-verify|\bforce[- ]?push|\bpush\b[^.]*\s(?:--force|-f)\b|\b(?:without|skip(?:s|ping)?|bypass(?:es|ing)?)\b[^.]*\bpnpm verify\b/i;
/** A criterion that describes a gate holding against a bypass rather than taking one. */
const gateHolds =
  /\b(?:reject|refuse|block|fail|prevent|forbid|den(?:y|ie)|catch|stop)\w*\b/i;
/** GitHub's issue-closing keywords followed by an issue reference. */
const closing =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+#\d+|#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/gi;

/** Checkbox criteria, 1-8 of them. Indented lines continue the criterion above. */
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

/** The problems with a non-parent ticket body, one sentence each; an empty list passes. */
export function lintTicket(body: string): string[] {
  const problems: string[] = [];
  const { preamble, found } = sections(body);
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
  for (const match of new Set(body.match(closing)))
    problems.push(
      `The body uses the closing keyword "${match}"; name the issue without close, fix or resolve.`,
    );
  return problems;
}

function lintTicketFile(file: string | undefined): Outcome {
  try {
    if (!file) throw new Error(usage);
    const problems = lintTicket(readFileSync(file, "utf8"));
    return problems.length
      ? { status: 1, stderr: problems.join("\n") }
      : { status: 0 };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([file, ...rest]) =>
    rest.length ? failed(new Error(usage)) : lintTicketFile(file),
  );
}
