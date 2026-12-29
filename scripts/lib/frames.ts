import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { issueNumber } from "./issue.ts";
import { repo } from "./project.ts";
import type { Runner } from "./runner.ts";
import {
  frameId,
  isSeparator,
  sections,
  stateColumns,
  stateRowProblems,
  tables,
} from "./ticket.ts";

type Step =
  | { readonly kind: "go offline" | "go online" | "wait 1 second" }
  | { readonly kind: "tap"; readonly name: string };

type LoggedAnswer = "Calm" | "Spotting noticed" | "every field";

interface Data {
  readonly periods: readonly {
    readonly start: string;
    readonly end?: string;
  }[];
  readonly today?: string;
  readonly logged?: readonly {
    readonly date: string;
    readonly answers: readonly LoggedAnswer[];
  }[];
  readonly recordedElsewhere?: string;
  readonly dayChangedElsewhere?: {
    readonly date: string;
    readonly after: string;
  };
  readonly failsSave: boolean;
  readonly failsSaveAfter?: string;
  readonly stallsSave?: boolean;
  readonly stallsHistory?: boolean;
  readonly stallsOpening?: boolean;
  readonly failsDelete?: boolean;
}

export interface Frame {
  readonly id: string;
  readonly stem: string;
  readonly html: string;
  readonly account: "none" | "open" | "revoked";
  readonly session: "signed-in" | "signed-out" | "revoked";
  readonly connection: "online" | "offline";
  readonly url: string;
  readonly data: Data;
  readonly steps: readonly Step[];
}

interface Row {
  id: string | undefined;
  header: readonly string[];
  cells: readonly string[];
}

function rowsUnder(runner: Runner, issue: string, heading: string): Row[] {
  const { body } = JSON.parse(
    runner.text("gh", [
      ...["issue", "view", issue, "--repo", repo],
      ...["--json", "body"],
    ]),
  ) as { body: string };
  return sections(body)
    .found.filter(({ name }) => name === heading)
    .flatMap(({ lines }) => tables(lines))
    .flatMap(([header = [], ...rows]) =>
      rows
        .filter((row) => !isSeparator(row))
        .map((cells) => ({
          id: cells[header.indexOf("Frame")]?.match(frameId)?.[0],
          header,
          cells,
        })),
    );
}

const valueOf = ({ header, cells }: Row, column: string) =>
  cells[header.indexOf(column)] ?? "";

const splitSteps = (action: string) =>
  action === "none"
    ? []
    : action.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((step) => step.trim());

function parseStep(text: string): Step | undefined {
  if (text === "go offline" || text === "go online" || text === "wait 1 second")
    return { kind: text };
  const name = /^tap "([^"]+)"$/.exec(text)?.[1];
  return name === undefined ? undefined : { kind: "tap", name };
}

function isoDate(monthDay: string, year: string) {
  const date = new Date(`${monthDay}, ${year} UTC`);
  return date.getUTCDate() === Number(monthDay.split(" ")[1])
    ? date.toISOString().slice(0, 10)
    : undefined;
}

const month =
  "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
const today = new RegExp(String.raw`^today is (${month} \d+), (\d{4})$`);
const openPeriod = new RegExp(
  String.raw`^one period from (${month} \d+), (\d{4}), last day unknown$`,
);
const elsewhere = new RegExp(
  String.raw`^a period from (${month} \d+) is recorded in another tab once the sheet is open$`,
);
const changedElsewhere = new RegExp(
  String.raw`^(${month} \d+) changes in another tab once (.+) is saved$`,
);
const failsAfter = /^the save fails once (.+) is saved$/;
const period = new RegExp(
  String.raw`^one period ((${month}) \d+) to (?:(${month}) )?(\d+), (\d{4})$`,
);

const loggedDays = new RegExp(
  String.raw`^(${month}) (\d+(?:(?:, \d+)* and \d+)?) ha(?:s|ve) ((?:Spotting noticed and )?Calm|Spotting noticed|every field) logged$`,
);

function parseLogged(part: string, year: string | undefined) {
  const [, name = "", days = "", answers = ""] = loggedDays.exec(part) ?? [];
  if (!name || !year) return undefined;
  const logged = days.split(/, | and /).flatMap((day) => {
    const date = isoDate(`${name} ${day}`, year);
    return date
      ? [{ date, answers: answers.split(" and ") as LoggedAnswer[] }]
      : [];
  });
  return logged.length === days.split(/, | and /).length ? logged : undefined;
}

function parseData(text: string): Data | undefined {
  const data: { -readonly [Key in keyof Data]: Data[Key] } = {
    periods: [],
    failsSave: false,
  };
  if (text === "none") return data;
  for (const part of text.split("; ")) {
    if (part === "the save fails") {
      data.failsSave = true;
      continue;
    }
    if (part === "the save does not finish") {
      data.stallsSave = true;
      continue;
    }
    if (part === "the history does not finish reading") {
      data.stallsHistory = true;
      continue;
    }
    if (part === "the account does not finish opening") {
      data.stallsOpening = true;
      continue;
    }
    const [, saved] = failsAfter.exec(part) ?? [];
    if (saved) {
      data.failsSaveAfter = saved;
      continue;
    }
    if (part === "the delete fails") {
      data.failsDelete = true;
      continue;
    }
    if (part.endsWith(" logged")) {
      const logged = parseLogged(part, data.today?.slice(0, 4));
      if (!logged) return undefined;
      data.logged = [...(data.logged ?? []), ...logged];
      continue;
    }
    const [, changed, after] = changedElsewhere.exec(part) ?? [];
    if (changed && after) {
      const date = data.today && isoDate(changed, data.today.slice(0, 4));
      if (!date) return undefined;
      data.dayChangedElsewhere = { date, after };
      continue;
    }
    const [, later] = elsewhere.exec(part) ?? [];
    if (later) {
      const start = data.today && isoDate(later, data.today.slice(0, 4));
      if (!start) return undefined;
      data.recordedElsewhere = start;
      continue;
    }
    const [, day = "", year = ""] =
      today.exec(part) ?? openPeriod.exec(part) ?? [];
    const [, from, first = "", last = first, to = "", ended = ""] =
      period.exec(part) ?? [];
    const start = from ? isoDate(from, ended) : isoDate(day, year);
    if (!start) return undefined;
    if (from) {
      const end = isoDate(`${last} ${to}`, ended);
      if (!end) return undefined;
      data.periods = [...data.periods, { start, end }];
    } else if (part.startsWith("today")) data.today = start;
    else data.periods = [...data.periods, { start }];
  }
  return data;
}

function rowProblems(row: Row): string[] {
  const { id, header, cells } = row;
  if (!id)
    return [`The row "${cells[0] ?? ""}" under ## Frames names no frame ID.`];
  const lacking = stateColumns.filter(({ name }) => !header.includes(name));
  if (lacking.length)
    return [
      `The frame ${id} is in a table without the columns ${lacking.map(({ name }) => name).join(", ")}; use the Frames template in .agents/skills/design-ticket/templates/frames.md.`,
    ];
  const invalid = stateRowProblems(id, header, cells);
  if (invalid.length) return invalid;
  const problems = splitSteps(valueOf(row, "Action"))
    .filter((step) => !parseStep(step))
    .map(
      (step) =>
        `The frame ${id} has the Action step "${step}", which this command cannot run; it runs go offline, go online, wait 1 second and tap "<accessible name>".`,
    );
  const data = valueOf(row, "Data");
  if (!parseData(data))
    problems.push(
      `The frame ${id} has the Data "${data}", which this command cannot set up; docs/agents/design-canvas.md, Frame check, lists what it can.`,
    );
  return problems;
}

function refuse(problems: readonly string[]) {
  if (problems.length) throw new Error(problems.join("\n"));
}

export function readFrames(
  issue: string,
  dir: string,
  runner: Runner,
): Frame[] {
  const rows = rowsUnder(runner, String(issueNumber(issue, "issue")), "Frames");
  if (!rows.length)
    throw new Error(`#${issue} has no frame in a table under ## Frames.`);
  refuse(rows.flatMap(rowProblems));

  const approved = new Map<string, readonly Row[]>();
  const problems: string[] = [];
  const frames = rows.map((row): Frame => {
    const id = row.id ?? "";
    const [design = "", stem = ""] = id.split("·");
    const listed =
      approved.get(design) ?? rowsUnder(runner, design, "Approved design");
    approved.set(design, listed);
    const match = listed.find((candidate) => candidate.id === id);
    const hash = match && valueOf(match, "SHA-256");
    const file = join(dir, `${stem}.dc.html`);
    const bytes = existsSync(file) ? readFileSync(file) : undefined;
    const actual = bytes && createHash("sha256").update(bytes).digest("hex");
    if (!hash)
      problems.push(
        `The frame ${id} has no SHA-256 in the ## Approved design table of #${design}.`,
      );
    else if (!actual) problems.push(`The frame ${id} has no file at ${file}.`);
    else if (actual !== hash)
      problems.push(
        `The file of the frame ${id} is not the approved one: its SHA-256 is ${actual}, and #${design} approves ${hash}.`,
      );
    return {
      id,
      stem,
      html: bytes?.toString("utf8") ?? "",
      account: valueOf(row, "Account") as Frame["account"],
      session: valueOf(row, "Session") as Frame["session"],
      connection: valueOf(row, "Connection") as Frame["connection"],
      url: valueOf(row, "URL"),
      data: parseData(valueOf(row, "Data")) ?? {
        periods: [],
        failsSave: false,
      },
      steps: splitSteps(valueOf(row, "Action")).flatMap(
        (step) => parseStep(step) ?? [],
      ),
    };
  });
  refuse(problems);
  return frames;
}
