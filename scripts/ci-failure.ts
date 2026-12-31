import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import {
  checksOf,
  failingJobReport,
  hasFailed,
  isWaiting,
  readPr,
} from "./pr-wait.ts";

export const usage = `Usage: pnpm ci:failure <pr number|url|branch>

Prints why each failed check on the current head of a pull request failed: the failed step and, for
each failure, its name, error, file and line, and the local command that reruns it. pnpm pr:wait
returns the same report. Says so when no check failed.`;

export function ciFailure(selector: string, runner: Runner): Outcome {
  const url = runner
    .text("gh", ["pr", "view", selector, "--json", "url", "--jq", ".url"])
    .trim();
  const commit = readPr(runner, url).commits.nodes[0]?.commit;
  if (!commit) throw new Error(`Pull request has no commit: ${url}`);
  const checks = checksOf(commit);
  const running = checks.filter(isWaiting).map(({ name }) => name);
  const reports = checks
    .filter(hasFailed)
    .map((check) =>
      [
        `${check.name}: ${check.url ?? "no link"}`,
        failingJobReport(runner, url, check.job) ?? "It has no job log.",
      ].join("\n"),
    );
  const stillRunning = running.length
    ? `Still running: ${running.join(", ")}.`
    : "";
  return {
    status: 0,
    stdout: reports.length
      ? [`Failed checks on ${commit.oid}:`, ...reports, stillRunning]
          .filter(Boolean)
          .join("\n\n")
      : `No check failed on ${commit.oid}. ${stillRunning}`.trim(),
  };
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const [selector] = positionals;
    if (!selector || positionals.length > 1) return failed(new Error(usage));
    return ciFailure(selector, systemRunner);
  });
}
