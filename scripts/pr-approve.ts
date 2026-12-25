import { parseArgs } from "node:util";
import { changedFiles, changedGuardrails } from "./commit-check.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { type Commits, fetchRange, viewPr } from "./pr-context.ts";

const usage = `Usage: pnpm pr:approve <pr number|url|branch> --head <sha>
       pnpm pr:approve <pr number|url|branch> --no-review "<reason>"

Approves an open PR to main for the merge queue. It sets a successful \`Reviewed\` commit status on
the PR's head commit, then marks a draft ready for review, or comments \`@Mergify queue\` on a PR
that is not a draft. An agent runs it only when the maintainer asks.

--head names the reviewed commit in full, and must still be the PR's head.
--no-review approves the current head without a review and records the reason in the status. It
refuses a PR that changes a file on the guardrail list (docs/agents/guardrails.md).`;

const FULL_SHA = /^[0-9a-f]{40}$/;
const NOT_REVIEWED = "Not reviewed: ";
const MAX_REASON = 140 - NOT_REVIEWED.length;

interface PullRequest extends Commits {
  number: number;
  url: string;
  state: string;
  isDraft: boolean;
  baseRefName: string;
}

function optionProblem(head: string | undefined, reason: string) {
  if (head !== undefined)
    return FULL_SHA.test(head)
      ? undefined
      : `--head needs a full 40-character commit SHA, not ${head}.`;
  if (!reason) return "--no-review needs a reason.";
  return reason.length > MAX_REASON
    ? `The --no-review reason can have at most ${String(MAX_REASON)} characters, not ${String(reason.length)}.`
    : undefined;
}

function prProblem(
  pr: PullRequest,
  reviewed: string | undefined,
  runner: Runner,
) {
  if (pr.state !== "OPEN") return `${pr.url} is ${pr.state}, not open.`;
  if (pr.baseRefName !== "main")
    return `${pr.url}: its base is ${pr.baseRefName}, not main.`;
  if (reviewed !== undefined)
    return reviewed === pr.headRefOid
      ? undefined
      : `${pr.url}: its head is ${pr.headRefOid}, not the reviewed ${reviewed}.`;
  const range = fetchRange(pr, runner);
  const guardrails = changedGuardrails(
    runner,
    changedFiles(runner, ...range),
    range,
  );
  return guardrails.length
    ? `${pr.url} changes guardrail files, which always need a review: ${guardrails.join(", ")}`
    : undefined;
}

export function runPrApprove(args: string[], runner: Runner): Outcome {
  try {
    const { values, positionals } = parseArgs({
      args,
      options: { head: { type: "string" }, "no-review": { type: "string" } },
      allowPositionals: true,
    });
    const [selector, ...rest] = positionals;
    const { head, "no-review": noReview } = values;
    if (
      !selector ||
      rest.length ||
      (head === undefined) === (noReview === undefined)
    )
      return failed(usage);
    const reason = noReview?.trim() ?? "";
    const badOption = optionProblem(head, reason);
    if (badOption) return failed(badOption);
    const pr = viewPr(
      selector,
      ",number,url,state,isDraft,baseRefName",
      runner,
    ) as PullRequest;
    const badPr = prProblem(pr, head, runner);
    if (badPr) return failed(badPr);

    const description =
      head === undefined ? NOT_REVIEWED + reason : "Reviewed at this commit";
    runner.text("gh", [
      ...["api", `repos/${repo}/statuses/${pr.headRefOid}`],
      ...["-f", "state=success", "-f", "context=Reviewed"],
      ...["-f", `description=${description}`],
    ]);
    const target = [String(pr.number), "--repo", repo];
    if (pr.isDraft) runner.text("gh", ["pr", "ready", ...target]);
    else
      runner.text("gh", [
        ...["pr", "comment", ...target],
        ...["--body", "@Mergify queue"],
      ]);
    return {
      status: 0,
      stdout: `${pr.url}: set Reviewed on ${pr.headRefOid} (${description}), then ${pr.isDraft ? "marked it ready for review" : "asked Mergify to queue it"}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main)
  await runCli(usage, (args) => runPrApprove(args, systemRunner));
