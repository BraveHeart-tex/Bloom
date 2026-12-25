import { buildEntry } from "./evidence-post.ts";
import {
  completeIssue,
  eligibleIssue,
  evidenceComment,
  marker,
  readIssue,
  refuse,
} from "./issue-finish.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Clock, systemClock } from "./lib/clock.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import {
  exactHeadRun,
  POLL,
  TIMEOUT,
  verifyRunsPath,
  type VerifyRun,
} from "./merge-check.ts";
import { declaredIssue } from "./pr-evidence.ts";

const limit = `${String(TIMEOUT / 60_000)} minutes`;

export const usage = `Usage: pnpm closeout:pr <pr>
       pnpm closeout:pr --commit <sha>

Closeout on merge (docs/agents/tickets.md "Closing"), run by .github/workflows/closeout.yml on
each push to main and replayable with workflow_dispatch. --commit <sha> closes out the merged PR
whose merge commit is sha, and skips a commit that no PR merged. A PR merged into main whose description
has exactly one \`Complete Bloom issue: #<n>\` line and a nonempty \`## Evidence\` section completes
issue n: it ticks the Acceptance criteria, posts one evidence entry naming the PR, the merged
commit, the PR's exact-head verify run that Merge check accepted and the PR's Evidence links, and
closes the issue as completed, reading each write back.

While that verify run is queued or in progress, such as a rerun at the moment of the merge, it waits
up to ${limit}.

An unmerged PR, or one with no declaration, is skipped. Two declarations, a malformed one, a
missing or empty Evidence section, no successful exact-head verify run, the pinned maintenance
issue (#84) and an issue closed without this merge's closeout fail and write nothing. The PR text
is data: only the issue number and the Evidence links are read from it. A rerun after a partial
or successful run reaches the same state without a duplicate comment; the entry carries the same
marker as pnpm issue:finish on the merged commit, so neither path posts twice. Calls GitHub with
GH_TOKEN, which needs issues: write, pull-requests: read and actions: read.`;

interface PullRequest {
  number: number;
  html_url: string;
  merged: boolean;
  merge_commit_sha: string | null;
  base: { ref: string };
  head: { sha: string; ref: string; repo: { full_name: string } | null };
  body: string | null;
}

interface Deps {
  runner: Runner;
  clock: Clock;
  today: () => Date;
}

const LINK = /https:\/\/[^\s<>()[\]]+/g;

function evidenceLinks(pr: PullRequest, lines: readonly string[]) {
  const range = evidenceRange(lines);
  if (!range)
    throw new Error(`PR #${String(pr.number)} has no ## Evidence section.`);
  const section = lines.slice(range.start, range.end);
  if (!section.some((line) => line.trim()))
    throw new Error(
      `PR #${String(pr.number)} has an empty ## Evidence section.`,
    );
  return [
    ...new Set(
      section.flatMap((line) =>
        [...line.matchAll(LINK)].map(([url]) => url.replace(/[.,;:]+$/, "")),
      ),
    ),
  ];
}

function latestRun(runner: Runner, pr: PullRequest) {
  const { sha, ref: branch } = pr.head;
  const { workflow_runs: runs } = JSON.parse(
    runner.text("gh", ["api", verifyRunsPath(repo, sha)]),
  ) as { workflow_runs: VerifyRun[] };
  const run = exactHeadRun(runs, {
    sha,
    branch,
    repository: pr.head.repo?.full_name ?? "",
  });
  if (!run)
    throw new Error(
      `PR #${String(pr.number)} has no pull_request verify run for its head ${sha}.`,
    );
  return run;
}

async function acceptedRun(
  { runner, clock }: Pick<Deps, "runner" | "clock">,
  pr: PullRequest,
) {
  const name = `PR #${String(pr.number)}'s exact-head verify run`;
  const started = clock.now();
  let run = latestRun(runner, pr);
  while (run.status !== "completed") {
    if (clock.now() - started >= TIMEOUT)
      throw new Error(`${name} did not finish in ${limit}: ${run.html_url}.`);
    await clock.sleep(POLL);
    run = latestRun(runner, pr);
  }
  if (run.conclusion !== "success")
    throw new Error(
      `${name} concluded ${run.conclusion ?? "nothing"}: ${run.html_url}.`,
    );
  return run;
}

async function closeout(ref: string, deps: Deps): Promise<Outcome> {
  const { runner, today } = deps;
  const pr = JSON.parse(
    runner.text("gh", ["api", `repos/${repo}/pulls/${ref}`]),
  ) as PullRequest;
  const name = `PR #${String(pr.number)}`;
  const sha = pr.merge_commit_sha;
  if (!pr.merged || pr.base.ref !== "main" || !sha)
    return { status: 0, stdout: `Skipped: ${name} is not merged into main.` };
  const lines = (pr.body ?? "").split(/\r?\n/);
  const declared = declaredIssue(lines);
  if (!declared)
    return { status: 0, stdout: `Skipped: ${name} declares no Bloom issue.` };
  if ("defect" in declared) throw new Error(`${name}: ${declared.defect}`);
  const links = evidenceLinks(pr, lines);
  const run = await acceptedRun(deps, pr);

  const issue = readIssue(runner, String(declared.issue));
  const ticked = eligibleIssue(issue);
  const fields = {
    Title: `closeout of ${name}`,
    Who: "closeout workflow",
    Environment: "CI",
    Commit: sha,
    Covers: `every acceptance criterion of #${String(issue.number)}`,
    Steps: `Merge check accepted verify run ${run.html_url} on the PR's exact head ${pr.head.sha}; the merge queue squash-merged ${pr.html_url} into main as ${sha}`,
    Expected: "a green exact-head verify run and a merge into main",
    Observed: `verify run ${String(run.id)} concluded success; merged as ${sha}`,
    Result: "pass",
    Artifacts: [
      `verify run ${run.html_url}`,
      `PR ${pr.html_url}`,
      `PR evidence ${links.join(", ") || `in ${pr.html_url}`}`,
    ].join("; "),
  };
  const evidence = {
    commit: sha,
    body: `${buildEntry(fields, today())}\n${marker(sha)}\n`,
  };
  if (
    issue.state !== "OPEN" &&
    !(
      issue.stateReason === "COMPLETED" &&
      evidenceComment(issue.comments, evidence)
    )
  )
    refuse(
      `#${String(issue.number)} is ${issue.state.toLowerCase()} without the closeout of ${sha}.`,
    );

  const comment = completeIssue(runner, issue, ticked, evidence);
  const result = {
    pr: pr.html_url,
    issue: issue.url,
    commit: sha,
    verify: run.html_url,
    criteria: ticked.boxes,
    comment,
    state: "CLOSED",
  };
  return { status: 0, stdout: JSON.stringify(result, null, 2) };
}

async function mergedBy(sha: string, deps: Deps): Promise<Outcome> {
  const prs = JSON.parse(
    deps.runner.text("gh", ["api", `repos/${repo}/commits/${sha}/pulls`]),
  ) as {
    number: number;
    merged_at: string | null;
    merge_commit_sha: string | null;
  }[];
  const pr = prs.find((pr) => pr.merged_at && pr.merge_commit_sha === sha);
  if (!pr) return { status: 0, stdout: `Skipped: no PR merged as ${sha}.` };
  return closeout(String(pr.number), deps);
}

export async function closeoutPr(args: string[], deps: Deps): Promise<Outcome> {
  try {
    if (args[0] === "--commit") {
      const [, sha, ...extra] = args;
      if (sha === undefined || extra.length || !/^[0-9a-f]{40}$/.test(sha))
        throw new Error(usage);
      return await mergedBy(sha, deps);
    }
    const [ref, ...extra] = args;
    if (ref === undefined || extra.length || !/^[1-9]\d*$/.test(ref))
      throw new Error(usage);
    return await closeout(ref, deps);
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) =>
    closeoutPr(args, {
      runner: systemRunner,
      clock: systemClock,
      today: () => new Date(),
    }),
  );
}
