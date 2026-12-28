import { stripVTControlCharacters } from "node:util";
import type { Runner } from "./runner.ts";

const LOG_LINES = 30;
const VERIFY = /^node scripts\/verify\.ts(?: --job \S+)?$/;
const SHARD = / --shard=\S+/;
const SILENT_FIRST_STEP = "pnpm install --frozen-lockfile";
const INSTALL_STEP = `##[group]Run ${SILENT_FIRST_STEP}`;
const STEP_FAILED = "##[error]Process completed with exit code";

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
          .replace(/^[^\t]*\t[^\t]*\t/, "")
          .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ""),
      )
      .filter((line) => line.trim());
    return lines.length ? lines : null;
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
}

const testName = (line: string) => {
  const vitest = /^\s*FAIL\s+(?:\S+\s+)?(\S+\.test\.[cm]?[jt]sx?\b.*)$/.exec(
    line,
  )?.[1];
  if (vitest) return vitest.replace(/ \[ \S+ \]$/, "").trim();
  const [, file, title] =
    /^\s*\d+\) \[[^\]]+\] › (\S+?):\d+:\d+ › (.+)$/.exec(line) ?? [];
  return file && title
    ? `${file} > ${title.replace(/ ─+$/, "").replaceAll(" › ", " > ")}`
    : undefined;
};

function overBudget(lines: readonly string[]) {
  const names: string[] = [];
  let listing = false;
  for (const line of lines) {
    if (line.startsWith("Tests over their time budget")) listing = true;
    else if (listing && line.startsWith("  "))
      names.push(
        `${line.trim().replace(/(?:: | took )[\d.]+s(?: of wall time)?, over the .*$/, "")} (over its time budget)`,
      );
    else listing = false;
  }
  return names;
}

export const commandsRun = (log: readonly string[]) =>
  log
    .map((line) => stripVTControlCharacters(line))
    .filter((line) => line.startsWith("$ "))
    .map((line) => line.slice(2).replace(SHARD, ""))
    .map((command) => (VERIFY.test(command) ? SILENT_FIRST_STEP : command));

function failedCommand(lines: readonly string[]) {
  if (
    lines.some((line) => line.endsWith(INSTALL_STEP)) &&
    lines.some((line) => line.startsWith(STEP_FAILED))
  )
    return SILENT_FIRST_STEP;
  const end = lines.findIndex((line) => line.startsWith("[ELIFECYCLE]"));
  return commandsRun(lines.slice(0, Math.max(end, 0))).at(-1);
}

export function namedFailures(log: readonly string[]): Failure[] {
  const lines = log.map((line) => stripVTControlCharacters(line));
  const tests = new Set([
    ...lines.flatMap((line) => testName(line) ?? []),
    ...overBudget(lines),
  ]);
  const command = failedCommand(lines);
  if (tests.size)
    return [...tests].map((name) => ({ name, command, wholeCheck: false }));
  return command ? [{ name: command, command, wholeCheck: true }] : [];
}
