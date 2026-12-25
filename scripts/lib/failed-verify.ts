import { stripVTControlCharacters } from "node:util";
import {
  commandsRun,
  type Failure,
  failedJobLog,
  logExcerpt,
  namedFailures,
} from "./job-log.ts";
import { MAIN_VERIFY, repo } from "./project.ts";
import type { Runner } from "./runner.ts";

export interface VerifyCheck {
  workflowName?: string;
  detailsUrl?: string;
  conclusion?: string | null;
  status?: string;
}

interface Job {
  name: string;
  databaseId: number;
  conclusion: string;
  steps?: { name: string; conclusion: string }[];
}

interface MainRun {
  databaseId: number;
  conclusion: string;
  url: string;
}

const FAILED = ["failure", "timed_out"];
const hasFailed = ({ conclusion }: { conclusion?: string | null }) =>
  FAILED.includes((conclusion ?? "").toLowerCase());

function failedRun(checks: readonly VerifyCheck[]) {
  const runOf = ({ detailsUrl }: VerifyCheck) =>
    Number(/\/actions\/runs\/(\d+)/.exec(detailsUrl ?? "")?.[1] ?? 0);
  const verify = checks.filter((check) => check.workflowName === "verify");
  const latest = Math.max(0, ...verify.map(runOf));
  const jobs = verify.filter((check) => runOf(check) === latest);
  return latest &&
    jobs.every(({ status }) => status === "COMPLETED") &&
    jobs.some(hasFailed)
    ? latest
    : undefined;
}

function readJobs(run: number, runner: Runner) {
  const { jobs } = JSON.parse(
    runner.text("gh", [
      ...["run", "view", String(run), "--repo", repo, "--json", "jobs"],
    ]),
  ) as { jobs: Job[] };
  return jobs;
}

function failuresOf(jobs: readonly Job[], runner: Runner) {
  return jobs.filter(hasFailed).map(({ name, databaseId, steps = [] }) => {
    const log = failedJobLog(runner, repo, databaseId);
    return {
      name,
      step: steps.find(hasFailed)?.name,
      log,
      failures: log ? namedFailures(log) : [],
    };
  });
}

function latestOnMain(runner: Runner) {
  const runs = JSON.parse(
    runner.text("gh", [
      ...["run", "list", "--workflow", MAIN_VERIFY.workflow, "--repo", repo],
      ...["--branch", "main", "--event", "push", "--status", "completed"],
      ...["--limit", "20", "--json", "databaseId,conclusion,url"],
    ]),
  ) as MainRun[];
  for (const { databaseId, conclusion, url } of runs) {
    if (conclusion === "cancelled") continue;
    const verify = readJobs(databaseId, runner).find(
      ({ name }) => name === MAIN_VERIFY.job,
    );
    if (verify && (verify.conclusion === "success" || hasFailed(verify)))
      return { verify, url };
  }
  return undefined;
}

type OnMain = (failure: Failure) => string;

function compareWithMain(runner: Runner): OnMain {
  try {
    const run = latestOnMain(runner);
    if (!run) return () => "unknown on main: no finished run found";
    const { verify, url } = run;
    const { conclusion } = verify;
    const jobs = failuresOf([verify], runner);
    const names = new Set(
      jobs.flatMap(({ failures }) => failures.map(({ name }) => name)),
    );
    const explained =
      conclusion === "success" ||
      (jobs.length > 0 && jobs.every(({ failures }) => failures.length > 0));
    const ran = new Set(jobs.flatMap(({ log }) => commandsRun(log ?? [])));
    return ({ name, command, wholeCheck }) => {
      if (names.has(name))
        return `also failing on main (${url})${wholeCheck ? ", a whole check: compare the errors in both logs" : ""}`;
      if (!explained)
        return `unknown on main: the cause of its red run is unknown, ${url}`;
      return conclusion === "success" || (command && ran.has(command))
        ? `not failing on main (${url})`
        : `unknown on main: its red run did not run the step that failed here, ${url}`;
    };
  } catch {
    return () => "unknown on main: its latest run cannot be read";
  }
}

export function failedVerifySection(
  checks: readonly VerifyCheck[],
  runner: Runner,
) {
  const run = failedRun(checks);
  if (run === undefined) return [];
  const header = `## Failed verify run\nhttps://github.com/${repo}/actions/runs/${String(run)}`;
  let jobs: ReturnType<typeof failuresOf>;
  try {
    jobs = failuresOf(readJobs(run, runner), runner);
  } catch {
    jobs = [];
  }
  if (!jobs.length)
    return [`${header}\n\nCause unknown: its failed jobs cannot be read.`];
  const onMain = jobs.some(({ failures }) => failures.length)
    ? compareWithMain(runner)
    : undefined;
  const reports = jobs.flatMap(({ name, step, log, failures }) => [
    [
      `${name}, step "${step ?? "unknown"}":`,
      ...(onMain && failures.length
        ? failures.map((failure) => `- \`${failure.name}\`: ${onMain(failure)}`)
        : [
            `Cause unknown: its log ${log ? "names no failure" : "cannot be read"}.`,
          ]),
    ].join("\n"),
    ...(log
      ? [
          `Last log lines:\n${stripVTControlCharacters(logExcerpt(log)).replace(/^/gm, "    ")}`,
        ]
      : []),
  ]);
  return [[header, ...reports].join("\n\n")];
}
