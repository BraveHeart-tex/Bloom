import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm evidence:post <issue> [--from <file>] [fields] [--gate <G> --item <n>]

Posts an evidence entry on <issue> in the docs/agents/evidence.md format and prints its URL.

Fields come from flags or from a filled template file (--from) of \`- <Field>: <value>\` lines,
the entry's own bullet list plus \`- Title:\`; indented lines continue the field above them.
Flags override the file.

  --title <text>        short title (required)
  --date <YYYY-MM-DD>   defaults to today
  --who <role|handle>   required
  --environment <env>   local, CI, preview, staging or production (required)
  --commit <sha>        full 40-character commit SHA (required)
  --device <text>       omit when no device is involved
  --covers <text>       required
  --steps <text>        required
  --expected <text>     required
  --observed <text>     required
  --result <result>     pass, fail or blocked (required)
  --artifacts <text>    required; write "none" when there are none

  --gate <G> --item <n> head the entry with gate G and post
                        \`<G> evidence, item <n>: <url>\` on G's record issue
  --record <n>          the record issue, required for P1 (#29, #30 or #31)
  --feasibility         head the entry \`## Feasibility (not gate evidence)\`; never with --gate
  --corrects <url>      post a correction: the entry's first line is \`Corrects <url>\`

It never edits or deletes a comment: correct an entry by posting a new one with --corrects.`;

const FIELDS = [
  "Date",
  "Who",
  "Environment",
  "Device",
  "Covers",
  "Steps",
  "Expected",
  "Observed",
  "Result",
  "Artifacts",
] as const;

type Field = (typeof FIELDS)[number] | "Title" | "Commit";

/** Every field a flag or template line can set. */
const INPUTS = ["Title", "Commit", ...FIELDS] as const;
const POSITIVE = /^[1-9]\d*$/;

const options = {
  title: { type: "string" },
  date: { type: "string" },
  who: { type: "string" },
  environment: { type: "string" },
  commit: { type: "string" },
  device: { type: "string" },
  covers: { type: "string" },
  steps: { type: "string" },
  expected: { type: "string" },
  observed: { type: "string" },
  result: { type: "string" },
  artifacts: { type: "string" },
  from: { type: "string" },
  gate: { type: "string" },
  item: { type: "string" },
  record: { type: "string" },
  feasibility: { type: "boolean" },
  corrects: { type: "string" },
} as const;

interface Deps {
  runner: Runner;
  readFile: (path: string) => string;
  today: () => Date;
}

const isoDate = (date: Date) =>
  [
    String(date.getFullYear()),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

/** Gate record issues from docs/agents/evidence.md. P1 has one per estimate. */
const RECORDS: Record<string, readonly number[]> = {
  T1: [65],
  P1: [29, 30, 31],
  L1: [58],
  B1: [55],
  A1: [57],
  N1: [23],
  N2: [63],
  R1: [64],
  W1: [59],
  U1: [60],
  O1: [66],
};

function refuse(message: string): never {
  throw new Error(message);
}

/** Reads a template's `- <Field>: <value>` lines; indented lines continue the field above. */
export function readTemplate(path: string, text: string) {
  const fields: Partial<Record<Field, string>> = {};
  const known: readonly string[] = INPUTS;
  let current: Field | undefined;
  for (const line of text.split(/\r?\n/)) {
    const match = /^- ([A-Za-z]+):(.*)$/.exec(line);
    if (match) {
      const name = match[1] ?? "";
      if (!known.includes(name)) {
        refuse(
          `${path}: unknown field \`${name}\`. Fields: ${known.join(", ")}.`,
        );
      }
      current = name as Field;
      fields[current] = (match[2] ?? "").trim();
    } else if (current && /^\s+\S/.test(line)) {
      fields[current] = `${fields[current] ?? ""}\n${line.trimEnd()}`;
    } else if (line.trim()) {
      current = undefined;
    }
  }
  return fields;
}

const bullet = (field: string, value: string) => {
  const [first = "", ...rest] = value.split("\n");
  return [`- ${field}:${first ? ` ${first}` : ""}`, ...rest].join("\n");
};

const REQUIRED = [
  "Title",
  "Who",
  "Environment",
  "Commit",
  "Covers",
  "Steps",
  "Expected",
  "Observed",
  "Result",
  "Artifacts",
] as const satisfies readonly Field[];
const ENVIRONMENTS = ["local", "CI", "preview", "staging", "production"];
const RESULTS = ["pass", "fail", "blocked"];
const COMMENT_URL =
  /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+#issuecomment-\d+$/;
// Shapes of GitHub, cloud and API tokens, bearer headers, JWTs and private keys.
const SECRET =
  /\b(?:gh[opsur]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|xox[abpors]-[\w-]{10,}|eyJ[\w-]{8,}\.eyJ[\w-]{8,}\.)|\bBearer\s+[\w.~+/-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const EMAIL = /[\w.+-]+@((?:[\w-]+\.)+[\w-]+)/g;
// Reserved for testing and documentation (RFC 2606): designated test accounts live here.
const RESERVED_DOMAIN =
  /(?:^|\.)(?:example\.(?:com|org|net)|test|example|invalid|localhost)$/i;

/** Refuses a value the content rule forbids: a token or key, or a non-test email address. */
function checkContent(field: string, value: string) {
  const rule =
    "The content rule in docs/agents/evidence.md forbids posting it.";
  if (SECRET.test(value))
    refuse(`${field} looks like it holds a token or key. ${rule}`);
  for (const [, domain = ""] of value.matchAll(EMAIL)) {
    if (!RESERVED_DOMAIN.test(domain)) {
      refuse(
        `${field} holds an email address outside the reserved test domains. ${rule}`,
      );
    }
  }
}

/** The record issue a gate's entry is linked on. */
function recordIssue(gate: string, record: string | undefined) {
  const records = RECORDS[gate];
  if (!records) {
    refuse(
      `Unknown gate \`${gate}\`. Gates: ${Object.keys(RECORDS).join(", ")}.`,
    );
  }
  const list = records.map((issue) => `#${String(issue)}`);
  if (record === undefined) {
    if (list.length > 1) {
      refuse(
        `${gate} has several record issues: pass --record with one of ${list.join(", ")}.`,
      );
    }
    return String(records[0]);
  }
  const issue = record.replace(/^#/, "");
  if (!list.includes(`#${issue}`)) {
    refuse(
      `#${issue} is not a record issue of ${gate}. Its record ${list.length > 1 ? "issues" : "issue"}: ${list.join(", ")}.`,
    );
  }
  return issue;
}

/** Entry fields from flags or a template; Title and Commit become the heading and Environment. */
export type EntryFields = Partial<Record<Field, string>>;

/**
 * Validates `fields` and renders the entry in the docs/agents/evidence.md format, refusing a
 * missing or invalid field or a value the content rule forbids. Date defaults to `today`.
 */
export function buildEntry(
  input: EntryFields,
  today: Date,
  heading: {
    gate?: string | undefined;
    feasibility?: boolean | undefined;
    corrects?: string | undefined;
  } = {},
) {
  const fields = { ...input };
  fields.Date ??= isoDate(today);
  for (const field of REQUIRED) {
    if (!fields[field]?.trim()) {
      refuse(
        `Missing required field: ${field}. Pass --${field.toLowerCase()} or a \`- ${field}:\` template line.`,
      );
    }
  }
  const { Commit = "", Environment = "", Result = "", Date: date } = fields;
  if (!/^[0-9a-f]{40}$/.test(Commit)) {
    refuse(
      `Commit must be a full 40-character SHA, got \`${Commit}\`. Use \`git rev-parse HEAD\`.`,
    );
  }
  if (!ENVIRONMENTS.includes(Environment)) {
    refuse(
      `Environment must be one of ${ENVIRONMENTS.join(", ")}, got \`${Environment}\`.`,
    );
  }
  if (!RESULTS.includes(Result)) {
    refuse(`Result must be one of ${RESULTS.join(", ")}, got \`${Result}\`.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    refuse(`Date must be YYYY-MM-DD, got \`${date}\`.`);
  }
  for (const [field, value] of Object.entries(fields))
    checkContent(field, value);

  const title = fields.Title ?? "";
  const lines = [
    ...(heading.corrects === undefined
      ? []
      : [`Corrects ${heading.corrects}`, ""]),
    heading.feasibility
      ? `## Feasibility (not gate evidence) - ${title}`
      : `## Evidence: ${heading.gate ?? "acceptance"} - ${title}`,
    "",
    ...FIELDS.filter((field) => fields[field] !== undefined).map((field) =>
      bullet(
        field,
        field === "Environment"
          ? `${Environment}; commit ${Commit}`
          : (fields[field] ?? ""),
      ),
    ),
    "",
  ];
  return lines.join("\n");
}

/** Builds the entry from `args` and posts it, plus its gate-record link when a gate is given. */
export function postEvidence(args: string[], deps: Deps): Outcome {
  try {
    const { values, positionals } = parseArgs({
      args,
      options,
      allowPositionals: true,
    });
    const [issue, ...extra] = positionals;
    if (issue === undefined || !POSITIVE.test(issue) || extra.length) {
      refuse(
        "Give the issue number to post on, such as `pnpm evidence:post 75`.",
      );
    }
    const fields =
      values.from === undefined
        ? {}
        : readTemplate(values.from, deps.readFile(values.from));
    for (const field of INPUTS) {
      const value = values[field.toLowerCase() as keyof typeof values];
      if (typeof value === "string") fields[field] = value;
    }
    const { gate, item, corrects } = values;
    if (
      gate === undefined &&
      (item !== undefined || values.record !== undefined)
    )
      refuse("--item and --record need --gate <G>.");
    if (gate !== undefined && values.feasibility) {
      refuse(
        "A feasibility entry never counts toward a gate: drop --gate or --feasibility.",
      );
    }
    const record =
      gate === undefined ? undefined : recordIssue(gate, values.record);
    if (gate !== undefined && (item === undefined || !POSITIVE.test(item))) {
      refuse(
        "--gate needs --item <n>, the gate's required-evidence item the entry covers.",
      );
    }
    if (corrects !== undefined && !COMMENT_URL.test(corrects)) {
      refuse(
        "--corrects needs the corrected entry's comment URL, such as https://github.com/<owner>/<repo>/issues/<n>#issuecomment-<id>.",
      );
    }
    const body = buildEntry(fields, deps.today(), {
      gate,
      feasibility: values.feasibility,
      corrects,
    });
    const url = postComment(deps.runner, issue, body);
    if (gate === undefined || record === undefined)
      return { status: 0, stdout: url };
    const line = `${gate} evidence, item ${item ?? ""}: ${url}`;
    let link: string;
    try {
      link = postComment(
        deps.runner,
        record,
        `${line}
`,
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        status: 1,
        stderr: `Posted ${url} but not its gate record link: ${reason}
Post the link by hand on #${record}: ${line}`,
      };
    }
    return { status: 0, stdout: `${url}\nGate record link: ${link}` };
  } catch (error) {
    return failed(error);
  }
}

/** Posts `body` on `issue` and returns the new comment's URL. */
function postComment(runner: Runner, issue: string, body: string) {
  return runner
    .text("gh", ["issue", "comment", issue, "--body-file", "-"], body)
    .trim();
}

if (import.meta.main) {
  await runCli(usage, (args) =>
    postEvidence(args, {
      runner: systemRunner,
      readFile: (path) => readFileSync(path, "utf8"),
      today: () => new Date(),
    }),
  );
}
