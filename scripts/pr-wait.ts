import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Process, type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:wait [pr number|url|branch] [--timeout <seconds>]

Waits for every check on the local HEAD of a pull request, then prints one JSON line:
{ result, url, head, mergeState, ... } where result is passed, failed (with each failing check and
an excerpt of its failing job log), conflict, head-changed or timeout. Run it from the PR's branch:
checks of an older push never count. Progress goes to stderr.
Exit: 0 passed, 8 timeout, 1 otherwise. Default timeout: 3600 seconds.`;

export interface Clock {
  now(): number;
  sleep(ms: number, signal: AbortSignal): Promise<void>;
}

interface Deps {
  runner: Runner;
  clock: Clock;
  progress: (line: string) => void;
}

const events = [
  "check_suite.status.changed",
  "head.changed",
  "state.changed",
  "merge_conflict",
]
  .map((type) => `com.github.pull_request.${type}.v1`)
  .join(",");
const REREAD_SOON = 15_000;
const REREAD_WHILE_LISTENING = 300_000;
const REREAD_WITHOUT_LISTENER = 60_000;
const PUSH_LAG = 60_000;
const EXPIRED_LISTENER_AGE = 60_000;
const EXIT: Partial<Record<string, number>> = { passed: 0, timeout: 8 };
const HEARTBEAT = 75_000;
const LOG_LINES = 30;

const query = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){pullRequest(number:$number){
    state mergeable mergeStateStatus
    baseRef{branchProtectionRule{requiredStatusCheckContexts}}
    commits(last:1){nodes{commit{oid
      status{contexts{context state targetUrl}}
      checkSuites(first:50){nodes{status workflowRun{databaseId}
        checkRuns(first:100,filterBy:{checkType:LATEST}){nodes{
          name status conclusion startedAt databaseId detailsUrl isRequired(pullRequestNumber:$number)}}}}}}}
  }}}`;

interface CheckRun {
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  databaseId: number;
  detailsUrl: string;
  isRequired: boolean;
}

interface Commit {
  oid: string;
  status: {
    contexts: { context: string; state: string; targetUrl: string | null }[];
  } | null;
  checkSuites: {
    nodes: {
      status: string;
      workflowRun: { databaseId: number } | null;
      checkRuns: { nodes: CheckRun[] };
    }[];
  };
}

interface PullRequest {
  state: string;
  mergeable: string;
  mergeStateStatus: string;
  baseRef: {
    branchProtectionRule: { requiredStatusCheckContexts: string[] } | null;
  } | null;
  commits: { nodes: { commit: Commit }[] };
}

interface Check {
  name: string;
  conclusion: string;
  url: string | null;
  required: boolean;
  job: number | null;
}

type Judgement =
  | { result: "pending" | "passed" | "conflict" }
  | { result: "failed"; failing: Check[] };

function parts(url: string) {
  const [owner = "", name = "", , number = ""] = new URL(url).pathname
    .slice(1)
    .split("/");
  return { owner, name, number };
}

function readPr(runner: Runner, url: string) {
  const { owner, name, number } = parts(url);
  const args = [
    "-F",
    `owner=${owner}`,
    "-F",
    `name=${name}`,
    "-F",
    `number=${number}`,
  ];
  const json = runner.text("gh", [
    "api",
    "graphql",
    ...args,
    "-f",
    `query=${query}`,
  ]);
  return (
    JSON.parse(json) as { data: { repository: { pullRequest: PullRequest } } }
  ).data.repository.pullRequest;
}

function latestRuns(commit: Commit) {
  const latest = new Map<string, CheckRun & { workflow: boolean }>();
  for (const suite of commit.checkSuites.nodes) {
    for (const run of suite.checkRuns.nodes) {
      const seen = latest.get(run.name);
      if (!seen || (run.startedAt ?? "") >= (seen.startedAt ?? "")) {
        latest.set(run.name, { ...run, workflow: suite.workflowRun !== null });
      }
    }
  }
  return [...latest.values()];
}

const waiting = ({ conclusion }: Check) =>
  ["PENDING", "EXPECTED"].includes(conclusion);
const succeeded = ({ conclusion }: Check) =>
  ["SUCCESS", "NEUTRAL", "SKIPPED"].includes(conclusion);

function judge(pr: PullRequest, commit: Commit): Judgement {
  if (pr.mergeable === "CONFLICTING") return { result: "conflict" };

  const runs = commit.checkSuites.nodes.filter((suite) => suite.workflowRun);
  if (!runs.length || runs.some((run) => run.status !== "COMPLETED"))
    return { result: "pending" };

  const checks: Check[] = latestRuns(commit).map((run) => ({
    name: run.name,
    conclusion:
      run.status === "COMPLETED" ? (run.conclusion ?? "PENDING") : "PENDING",
    url: run.detailsUrl,
    required: run.isRequired,
    job: run.workflow ? run.databaseId : null,
  }));
  for (const status of commit.status?.contexts ?? []) {
    checks.push({
      name: status.context,
      conclusion: status.state,
      url: status.targetUrl,
      required: false,
      job: null,
    });
  }

  const contexts =
    pr.baseRef?.branchProtectionRule?.requiredStatusCheckContexts ?? [];
  const marked = checks.filter(
    (check) => check.required || contexts.includes(check.name),
  );
  const required = marked.length || contexts.length ? marked : checks;
  const missing = contexts.some(
    (name) => !checks.some((check) => check.name === name),
  );
  if (missing || required.some(waiting)) return { result: "pending" };
  if (required.every(succeeded)) return { result: "passed" };
  return {
    result: "failed",
    failing: checks.filter((check) => !succeeded(check) && !waiting(check)),
  };
}

function logExcerpt(runner: Runner, url: string, job: number | null) {
  if (job === null) return null;
  const { owner, name } = parts(url);
  try {
    const log = runner.text("gh", [
      "run",
      "view",
      "--job",
      String(job),
      "--log-failed",
      "--repo",
      `${owner}/${name}`,
    ]);
    const lines = log
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(/^[^\t]*\t[^\t]*\t/, "")
          .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ""),
      )
      .filter((line) => line.trim());
    return lines.length ? lines.slice(-LOG_LINES).join("\n") : null;
  } catch {
    return null;
  }
}

function checkProgress(write: (line: string) => void) {
  let previous = new Map<string, string>();
  let summary = "waiting for checks";
  return {
    update(commit: Commit) {
      const current = new Map(
        latestRuns(commit).map((run) => [
          run.name,
          run.conclusion ?? run.status,
        ]),
      );
      for (const status of commit.status?.contexts ?? [])
        current.set(status.context, status.state);
      for (const [name, state] of current) {
        if (previous.get(name) !== state) write(`[pr:wait] ${name}: ${state}`);
      }
      previous = current;
      const counts = new Map<string, number>();
      for (const state of current.values())
        counts.set(state, (counts.get(state) ?? 0) + 1);
      summary =
        [...counts]
          .map(([state, count]) => `${String(count)} ${state.toLowerCase()}`)
          .join(", ") || "waiting for checks";
    },
    heartbeat(seconds: number) {
      write(`[pr:wait] ${String(seconds)}s elapsed: ${summary}`);
    },
  };
}

export async function waitPr(
  {
    selector,
    timeoutSeconds,
  }: { selector?: string | undefined; timeoutSeconds: number },
  { runner, clock, progress: write }: Deps,
): Promise<Outcome> {
  const head = runner.text("git", ["rev-parse", "HEAD"]).trim();
  const url = runner
    .text("gh", [
      "pr",
      "view",
      ...(selector ? [selector] : []),
      "--json",
      "url",
      "--jq",
      ".url",
    ])
    .trim();
  const started = clock.now();
  const elapsed = () => clock.now() - started;
  const left = () => timeoutSeconds * 1000 - elapsed();
  const progress = checkProgress(write);
  let lastHeartbeat = 0;

  let listener: Process | undefined;
  let finished = false;
  let signalled = false;
  let interrupt: AbortController | undefined;
  const signal = () => {
    signalled = true;
    interrupt?.abort();
  };
  const pause = async (ms: number) => {
    if (!signalled) {
      interrupt = new AbortController();
      await clock.sleep(Math.max(0, Math.min(ms, left())), interrupt.signal);
      interrupt = undefined;
    }
    const woken = signalled;
    signalled = false;
    return woken;
  };
  const listen = () => {
    const opened = clock.now();
    const timeout = String(Math.ceil(left() / 1000) + 5);
    const process = runner.start("gh", [
      ...[
        "event",
        "listen",
        "--resource",
        url,
        "--event",
        events,
        "--follow",
        "--timeout",
        timeout,
      ],
    ]);
    listener = process;
    process.onOutput(signal);
    process.onClose(() => {
      if (listener === process) listener = undefined;
      if (
        !finished &&
        clock.now() - opened > EXPIRED_LISTENER_AGE &&
        left() > 0
      )
        listen();
      signal();
    });
  };

  try {
    listen();
    let woken = await pause(30_000);
    let seenHead = false;
    let errors = 0;
    for (;;) {
      let soon = woken;
      let mergeState: string | undefined;
      let outcome:
        | Judgement
        | { result: "head-changed"; current: string }
        | { result: "timeout" } = {
        result: "pending",
      };
      try {
        const pr = readPr(runner, url);
        errors = 0;
        mergeState = pr.mergeStateStatus;
        if (pr.state !== "OPEN")
          throw new Error(`Pull request is ${pr.state.toLowerCase()}: ${url}`);
        const commit = pr.commits.nodes[0]?.commit;
        if (commit?.oid === head) {
          seenHead = true;
          progress.update(commit);
          outcome = judge(pr, commit);
        } else if (commit && (seenHead || elapsed() > PUSH_LAG)) {
          outcome = { result: "head-changed", current: commit.oid };
        } else {
          soon = true;
        }
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith("Pull request is")
        )
          throw error;
        if (++errors === 5) throw error;
        soon = true;
      }
      if (outcome.result === "pending" && left() <= 0)
        outcome = { result: "timeout" };
      if (outcome.result !== "pending") {
        const { result } = outcome;
        let extra = {};
        if (outcome.result === "failed") {
          extra = {
            failed: outcome.failing.map(
              ({ name, conclusion, url: checkUrl, job }) => ({
                name,
                conclusion,
                url: checkUrl,
                log: logExcerpt(runner, url, job),
              }),
            ),
          };
        } else if (outcome.result === "head-changed") {
          extra = { current: outcome.current };
        }
        return {
          status: EXIT[result] ?? 1,
          stdout: JSON.stringify({ result, url, head, mergeState, ...extra }),
        };
      }
      if (elapsed() - lastHeartbeat >= HEARTBEAT) {
        lastHeartbeat = elapsed();
        progress.heartbeat(Math.floor(lastHeartbeat / 1000));
      }
      woken = await pause(
        soon
          ? REREAD_SOON
          : listener
            ? REREAD_WHILE_LISTENING
            : REREAD_WITHOUT_LISTENER,
      );
    }
  } finally {
    finished = true;
    const open = listener;
    listener = undefined;
    open?.kill();
  }
}

const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms, signal) =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    }),
};

if (import.meta.main) {
  await runCli(usage, async (args) => {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { timeout: { type: "string", default: "3600" } },
    });
    const timeoutSeconds = Number(values.timeout);
    if (positionals.length > 1 || !(timeoutSeconds > 0))
      return failed(new Error(usage));
    const listenersToKillOnSignal: Process[] = [];
    const runner: Runner = {
      ...systemRunner,
      start: (command, startArgs) => {
        const process = systemRunner.start(command, startArgs);
        listenersToKillOnSignal.push(process);
        return process;
      },
    };
    process.on("exit", () => {
      for (const listener of listenersToKillOnSignal) listener.kill();
    });
    for (const [name, code] of Object.entries({
      SIGHUP: 129,
      SIGINT: 130,
      SIGTERM: 143,
    })) {
      process.on(name, () => process.exit(code));
    }
    return waitPr(
      { selector: positionals[0], timeoutSeconds },
      {
        runner,
        clock: systemClock,
        progress: (line) => {
          console.error(line);
        },
      },
    );
  });
}
