import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Clock, systemClock } from "./lib/clock.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const MISSING_AFTER = 10 * 60_000;
export const TIMEOUT = 40 * 60_000;
export const POLL = 15_000;
const METADATA_JOB = "commit-metadata";
export const MODE_PROOF = "Verify mode: ";
export const MODE_JOBS = {
  full: [
    "Full verify (non-browser)",
    "Full verify (browser 1/3)",
    "Full verify (browser 2/3)",
    "Full verify (browser 3/3)",
  ],
  markdown: ["Markdown checks"],
} as const satisfies Record<string, readonly string[]>;
const minutes = (ms: number) => String(ms / 60_000);

export const usage = `Usage: pnpm merge:check

The pull request's Merge check, run by the commit-metadata workflow after its ${METADATA_JOB} job
whatever that job's outcome, because GitHub counts a skipped required check as passing. Passes only
when the ${METADATA_JOB} job succeeded and the latest pull_request verify run for the PR's exact head
SHA, branch and repository succeeded with exactly one successful \`${MODE_PROOF}<mode>\` job, every job of
that mode succeeded and the other mode's jobs skipped, waiting while that run is queued or in
progress. Fails on a missing or contradictory mode, on a
failed, cancelled or skipped run, on no run after ${minutes(MISSING_AFTER)} minutes, on a run unfinished
after ${minutes(TIMEOUT)} minutes, and on a metadata job that did not succeed. Reads NEEDS (the
workflow's toJSON(needs)), GITHUB_REPOSITORY, PR_HEAD, PR_BRANCH and PR_REPOSITORY; calls GitHub with
GH_TOKEN, which needs actions: read. Needs no installed dependencies.`;

export interface VerifyRun {
  id: number;
  head_sha: string;
  head_branch: string | null;
  head_repository: { full_name: string } | null;
  event: string;
  status: string | null;
  conclusion: string | null;
  html_url: string;
}

export interface VerifyJob {
  name: string;
  conclusion: string | null;
}

export interface Head {
  sha: string;
  branch: string;
  repository: string;
}

interface Verdict {
  result: "passed" | "failed" | "pending";
  reason: string;
  run?: VerifyRun;
}

function metadataResult(needs: string | undefined) {
  try {
    const parsed: unknown = JSON.parse(needs ?? "");
    const job: unknown =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)[METADATA_JOB]
        : undefined;
    const result: unknown =
      job && typeof job === "object"
        ? (job as Record<string, unknown>).result
        : undefined;
    return typeof result === "string" ? result : "missing";
  } catch {
    return "not valid JSON";
  }
}

function metadataVerdict(needs: string | undefined): Verdict | undefined {
  const result = metadataResult(needs);
  if (result === "success") return undefined;
  return {
    result: "failed",
    reason: `the ${METADATA_JOB} job result is ${result}`,
  };
}

export function exactHeadRun(runs: readonly VerifyRun[], head: Head) {
  return runs
    .filter(
      (candidate) =>
        candidate.head_sha === head.sha &&
        candidate.head_branch === head.branch &&
        candidate.head_repository?.full_name === head.repository &&
        candidate.event === "pull_request",
    )
    .reduce<VerifyRun | undefined>(
      (latest, candidate) =>
        latest && latest.id > candidate.id ? latest : candidate,
      undefined,
    );
}

const isMode = (name: string): name is keyof typeof MODE_JOBS =>
  Object.hasOwn(MODE_JOBS, name);

function modeVerdict(
  run: VerifyRun,
  jobs: readonly VerifyJob[] | undefined,
  sha: string,
): Verdict {
  const fail = (reason: string): Verdict => ({
    result: "failed",
    run,
    reason: `verify run ${String(run.id)} ${reason}: ${run.html_url}`,
  });
  if (!jobs) return fail("has no job list");
  const proofs = jobs.filter((job) => job.name.startsWith(MODE_PROOF));
  const [proof] = proofs;
  if (proofs.length !== 1 || !proof)
    return fail(
      `published ${String(proofs.length)} \`${MODE_PROOF}\` jobs, not exactly one`,
    );
  if (proof.conclusion !== "success")
    return fail(`\`${proof.name}\` concluded ${proof.conclusion ?? "nothing"}`);
  const mode = proof.name.slice(MODE_PROOF.length);
  if (!isMode(mode)) return fail(`selected unknown mode "${mode}"`);
  for (const name of MODE_JOBS[mode]) {
    const job = jobs.find((candidate) => candidate.name === name);
    if (job?.conclusion !== "success")
      return fail(
        `in ${mode} mode: ${name} ${job ? `concluded ${job.conclusion ?? "nothing"}` : "is missing"}`,
      );
  }
  for (const [other, names] of Object.entries(MODE_JOBS)) {
    if (other === mode) continue;
    for (const name of names) {
      const job = jobs.find((candidate) => candidate.name === name);
      if (job && job.conclusion !== "skipped")
        return fail(
          `in ${mode} mode: ${other}-mode job ${name} concluded ${job.conclusion ?? "nothing"}, not skipped`,
        );
    }
  }
  return {
    result: "passed",
    run,
    reason: `verify run ${String(run.id)} succeeded in ${mode} mode for ${sha}`,
  };
}

export const verifyRunsPath = (repo: string, sha: string) =>
  `repos/${repo}/actions/workflows/verify.yml/runs?event=pull_request&head_sha=${sha}&per_page=100`;

export function judgeMergeCheck({
  needs,
  runs,
  jobs,
  head,
  elapsed,
}: {
  needs: string | undefined;
  runs: readonly VerifyRun[];
  jobs: readonly VerifyJob[] | undefined;
  head: Head;
  elapsed: number;
}): Verdict {
  const metadata = metadataVerdict(needs);
  if (metadata) return metadata;
  const run = exactHeadRun(runs, head);
  if (!run) {
    if (elapsed >= MISSING_AFTER)
      return {
        result: "failed",
        reason: `no pull_request verify run for ${head.sha} on ${head.branch} in ${head.repository} after ${minutes(MISSING_AFTER)} minutes`,
      };
    return { result: "pending", reason: `no verify run yet for ${head.sha}` };
  }
  if (run.status !== "completed") {
    if (elapsed >= TIMEOUT)
      return {
        result: "failed",
        run,
        reason: `verify run ${String(run.id)} did not finish in ${minutes(TIMEOUT)} minutes`,
      };
    return {
      result: "pending",
      run,
      reason: `verify run ${String(run.id)} is ${run.status ?? "pending"} for ${head.sha}`,
    };
  }
  if (run.conclusion !== "success")
    return {
      result: "failed",
      run,
      reason: `verify run ${String(run.id)} concluded ${run.conclusion ?? "without a conclusion"}: ${run.html_url}`,
    };
  return modeVerdict(run, jobs, head.sha);
}

interface Deps {
  runner: Runner;
  clock: Clock;
  progress: (line: string) => void;
}

const end = (verdict: Verdict): Outcome =>
  verdict.result === "passed"
    ? { status: 0, stdout: `Merge check passed: ${verdict.reason}` }
    : { status: 1, stderr: `Merge check failed: ${verdict.reason}` };

export async function runMergeCheck(
  env: Partial<Record<string, string>>,
  { runner, clock, progress }: Deps,
): Promise<Outcome> {
  try {
    const {
      NEEDS: needs,
      GITHUB_REPOSITORY: repo,
      PR_HEAD: sha,
      PR_BRANCH: branch,
      PR_REPOSITORY: repository,
    } = env;
    if (!repo || !/^[0-9a-f]{40}$/i.test(sha ?? "") || !branch || !repository)
      throw new Error(
        `Expected GITHUB_REPOSITORY, PR_HEAD (a full SHA), PR_BRANCH and PR_REPOSITORY.\n\n${usage}`,
      );
    const metadata = metadataVerdict(needs);
    if (metadata) return end(metadata);
    const head = { sha: sha ?? "", branch, repository };
    const path = verifyRunsPath(repo, head.sha);
    const started = clock.now();
    let previous: string | undefined;
    for (;;) {
      const { workflow_runs: runs } = JSON.parse(
        runner.text("gh", ["api", path]),
      ) as { workflow_runs: VerifyRun[] };
      const run = exactHeadRun(runs, head);
      const jobs =
        run?.status === "completed" && run.conclusion === "success"
          ? (
              JSON.parse(
                runner.text("gh", [
                  "api",
                  `repos/${repo}/actions/runs/${String(run.id)}/jobs?per_page=100`,
                ]),
              ) as { jobs: VerifyJob[] }
            ).jobs
          : undefined;
      const verdict = judgeMergeCheck({
        needs,
        runs,
        jobs,
        head,
        elapsed: clock.now() - started,
      });
      if (verdict.result !== "pending") return end(verdict);
      if (verdict.reason !== previous) progress(verdict.reason);
      previous = verdict.reason;
      await clock.sleep(POLL);
    }
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, () =>
    runMergeCheck(process.env, {
      runner: systemRunner,
      clock: systemClock,
      progress: (line) => {
        console.log(line);
      },
    }),
  );
}
