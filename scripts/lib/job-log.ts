import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { shellWord } from "./output-page.ts";
import type { Runner } from "./runner.ts";

const LOG_LINES = 30;
const VERIFY = /^node scripts\/verify\.ts(?: --job \S+)?$/;
const SHARD = / --shard=\S+/;
const SILENT_FIRST_STEP = "pnpm install --frozen-lockfile";
const BUILD = /^(?:vite build|wrangler deploy)\b/;
const NAMES_ITS_FILE = /^(?:##\[error\])?\S+\(\d+,\d+\): /;
const STEP = "##[group]Run ";
const STEP_FAILED = "##[error]Process completed with exit code";
const ESCAPE_SHOWN_AS_TEXT = /\^\[\[[\d;]*m/g;
const PROJECT_ROOTS: Partial<Record<string, string>> = { worker: "apps/api/" };

const { scripts } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { scripts: Record<string, string> };

export function failedJobLog(runner: Runner, repo: string, job: number) {
  try {
    const lines = runner
      .text("gh", [
        ...["run", "view", "--job", String(job), "--log-failed"],
        ...["--repo", repo],
      ])
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(/^[^\t]*\t[^\t]*\t\uFEFF?/, "")
          .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, "")
          .replace(ESCAPE_SHOWN_AS_TEXT, ""),
      )
      .map((line) => stripVTControlCharacters(line))
      .filter((line) => line.trim());
    const failed = lines.findLastIndex((line) => line.startsWith(STEP_FAILED));
    const untilCleanup = failed < 0 ? lines : lines.slice(0, failed + 1);
    return untilCleanup.length ? untilCleanup : null;
  } catch {
    return null;
  }
}

export const logExcerpt = (lines: readonly string[]) =>
  lines.slice(-LOG_LINES).join("\n");

export interface Failure {
  name: string;
  command: string | undefined;
  wholeCheck: boolean;
  at?: string | undefined;
  errors: string[];
  rerun: string | undefined;
}

type FailedTest = Pick<Failure, "name" | "at" | "errors" | "rerun">;

const VITEST = /^\s*FAIL\s+(?:(\S+)\s+)?(\S+\.test\.[cm]?[jt]sx?)\b(.*)$/;
const PLAYWRIGHT = /^\s*\d+\) \[[^\]]+\] › (\S+?):(\d+):\d+ › (.+)$/;
const BLOCK_END =
  /^(?:⎯|##\[|\s*Test Files |\s+attachment #|\s+Error Context:|\s+\d+ (?:failed|passed)\b)/;
const CODE_FRAME = /^\s*>?\s*\d*\s*\|/;
const STACK = /^\s*(?:at|❯) (?:.*[\s(])?([^\s()]+?):(\d+)(?::\d+)?\)?$/;

function blockAfter(lines: readonly string[], header: number) {
  const rest = lines.slice(header + 1);
  const end = rest.findIndex(
    (line) =>
      BLOCK_END.test(line) || VITEST.test(line) || PLAYWRIGHT.test(line),
  );
  return end < 0 ? rest : rest.slice(0, end);
}

function errorLines(block: readonly string[]) {
  const errors: string[] = [];
  let inCallLog = false;
  for (const line of block) {
    if (/^\s*Call log:/.test(line)) inCallLog = true;
    else if (CODE_FRAME.test(line) || STACK.test(line)) inCallLog = false;
    else if (!inCallLog) errors.push(line.replace(/^ {4}/, ""));
  }
  return errors;
}

function locationIn(block: readonly string[], file: string) {
  const places = block.flatMap((line) => {
    const [, path, number] = STACK.exec(line) ?? [];
    return path && number ? [{ path, number }] : [];
  });
  return places.find(({ path }) => path === file || path.endsWith(`/${file}`));
}

function vitestRerun(file: string, titles: readonly string[], project = "") {
  const pattern = titles
    .map((title) => title.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"))
    .join(".+");
  return [
    "pnpm test",
    ...(project ? [`--project ${project}`] : []),
    file,
    ...(pattern ? [`-t ${shellWord(pattern)}`] : []),
  ].join(" ");
}

function vitestTest(
  lines: readonly string[],
  index: number,
): FailedTest | undefined {
  const [, label, file, rest = ""] = VITEST.exec(lines[index] ?? "") ?? [];
  if (!file) return undefined;
  const project = label?.replaceAll("|", "");
  const title = rest.replace(/ \[ \S+ \]$/, "").trim();
  let header = index;
  while (VITEST.test(lines[header + 1] ?? "")) header += 1;
  const block = blockAfter(lines, header);
  const line = locationIn(block, file)?.number;
  return {
    name: [file, title].filter(Boolean).join(" "),
    at: line && `${PROJECT_ROOTS[project ?? ""] ?? ""}${file}:${line}`,
    errors: errorLines(block),
    rerun: vitestRerun(file, title.split(/(?:^| )> /).filter(Boolean), project),
  };
}

function playwrightTest(
  lines: readonly string[],
  index: number,
): FailedTest | undefined {
  const [, file, declared, title] = PLAYWRIGHT.exec(lines[index] ?? "") ?? [];
  if (!file || !declared || !title) return undefined;
  const block = blockAfter(lines, index);
  const line = locationIn(block, file)?.number ?? declared;
  return {
    name: `${file} > ${title.replace(/ ─+$/, "").trim().replaceAll(" › ", " > ")}`,
    at: `apps/web/${file}:${line}`,
    errors: errorLines(block),
    rerun: `pnpm test:browser ${file}:${declared}`,
  };
}

function overBudget(lines: readonly string[]) {
  const tests: FailedTest[] = [];
  let listing = false;
  for (const line of lines) {
    if (line.startsWith("Tests over their time budget")) listing = true;
    else if (listing && line.startsWith("  ")) {
      const name = line
        .trim()
        .replace(/(?:: | took )[\d.]+s(?: of wall time)?, over the .*$/, "");
      const [file = "", ...titles] = name.split(" > ");
      tests.push({
        name: `${name} (over its time budget)`,
        errors: [line.trim()],
        rerun: file.includes(".spec.")
          ? `pnpm test:browser ${file}`
          : titles.length
            ? vitestRerun(file, titles)
            : undefined,
      });
    } else listing = false;
  }
  return tests;
}

export const commandsRun = (log: readonly string[]) =>
  log
    .filter((line) => line.startsWith("$ "))
    .map((line) => line.slice(2).replace(SHARD, ""))
    .map((command) => (VERIFY.test(command) ? SILENT_FIRST_STEP : command));

export const failedStep = (lines: readonly string[]) =>
  lines.findLast((line) => line.startsWith(STEP))?.slice("##[group]".length);

function untilFailure(lines: readonly string[]) {
  const end = lines.findIndex((line) => line.startsWith("[ELIFECYCLE]"));
  return lines.slice(0, Math.max(end, 0));
}

const installStepFailed = (lines: readonly string[]) =>
  failedStep(lines) === `Run ${SILENT_FIRST_STEP}` &&
  lines.some((line) => line.startsWith(STEP_FAILED));

function rerunCheck(commands: readonly string[], command: string) {
  if (command === SILENT_FIRST_STEP) return command;
  for (const ran of commands.toReversed()) {
    const [script] = Object.entries(scripts).find(
      ([, value]) => ran === value || ran.startsWith(`${value} `),
    ) ?? [undefined];
    if (script)
      return `pnpm ${script}${ran.slice((scripts[script] ?? "").length)}`;
  }
  return command;
}

function checkErrors(lines: readonly string[], command: string) {
  const start = lines.findLastIndex(
    (line) => line.startsWith("$ ") || line === "##[endgroup]",
  );
  const output = lines
    .slice(start + 1)
    .filter(
      (line, index, all) =>
        !line.startsWith(STEP_FAILED) &&
        !(NAMES_ITS_FILE.test(line) && all.indexOf(line) < index),
    );
  const firstError = BUILD.test(command)
    ? output.findIndex((line) => /\berror\b/i.test(line))
    : 0;
  return output
    .slice(Math.max(firstError - 1, 0))
    .map((line) => line.replace(/^##\[(?:error|warning)\]/, ""));
}

export function namedFailures(lines: readonly string[]): Failure[] {
  const tests = new Map<string, FailedTest>();
  for (const failure of [
    ...lines.flatMap(
      (_, index) =>
        vitestTest(lines, index) ?? playwrightTest(lines, index) ?? [],
    ),
    ...overBudget(lines),
  ])
    if (!tests.has(failure.name)) tests.set(failure.name, failure);
  const installFailed = installStepFailed(lines);
  const ran = installFailed ? lines : untilFailure(lines);
  const commands = commandsRun(ran);
  const command = installFailed ? SILENT_FIRST_STEP : commands.at(-1);
  const rerun = command && rerunCheck(commands, command);
  if (tests.size)
    return [...tests.values()].map((failure) => ({
      ...failure,
      command,
      wholeCheck: false,
      rerun: failure.rerun ?? rerun,
    }));
  return command
    ? [
        {
          name: command,
          command,
          wholeCheck: true,
          errors: checkErrors(ran, command),
          rerun,
        },
      ]
    : [];
}
