import {
  type Failure,
  failedJobLog,
  failedStep,
  namedFailures,
} from "./job-log.ts";
import type { Runner } from "./runner.ts";

const MAX_FAILURES = 5;
const MAX_ERROR_LINES = 15;
const MAX_LINE_LENGTH = 300;

const shorten = (line: string) =>
  line.length > MAX_LINE_LENGTH
    ? `${line.slice(0, MAX_LINE_LENGTH)} [line cut]`
    : line;

function describe({ name, at, errors, rerun }: Failure) {
  const leftOut = errors.length - MAX_ERROR_LINES;
  return [
    name,
    ...[
      ...(at ? [`At: ${at}`] : []),
      ...errors.slice(0, MAX_ERROR_LINES).map(shorten),
      ...(errors.length ? [] : ["(its log shows no error)"]),
      ...(leftOut > 0 ? [`(${String(leftOut)} more lines left out)`] : []),
      ...(rerun ? [`Rerun: ${rerun}`] : []),
    ].map((line) => `  ${line}`),
  ].join("\n");
}

export function failureReport(runner: Runner, repo: string, job: number) {
  const fullLog = `Full log: scripts/gh.sh run view --job ${String(job)} --log --repo ${repo}`;
  const log = failedJobLog(runner, repo, job);
  if (!log) return `Its log cannot be read. ${fullLog}`;
  const failures = namedFailures(log);
  const leftOut = failures.length - MAX_FAILURES;
  return [
    `Failed step: ${failedStep(log) ?? "unknown"}`,
    ...failures.slice(0, MAX_FAILURES).map(describe),
    ...(failures.length ? [] : [`No failure is named in its log. ${fullLog}`]),
    ...(leftOut > 0
      ? [`${String(leftOut)} more failures left out. ${fullLog}`]
      : []),
  ].join("\n\n");
}
