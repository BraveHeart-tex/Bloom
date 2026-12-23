import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:context <pr number|url|branch>

Prints what a pull request review reads, in one call: the PR's title, state, head commit and
check conclusions; each changed file's +/- with its kind (source, test, docs or excluded) and
the net source lines the ~400-line split rule counts; the linked issue (\`Complete Bloom issue:
#<n>\`) with its body; the PR description; and the diff without excluded files, which are
named instead. Excluded: pnpm-lock.yaml, dist/, *.snap, scripts/fixtures/ and generated
apps/api/worker-configuration.d.ts.`;

const EXCLUDED = [
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)dist\//,
  /\.snap$/,
  /^scripts\/fixtures\//,
  /^apps\/api\/worker-configuration\.d\.ts$/,
];
const TEST = [/\.test\.tsx?$/, /(^|\/)test-support\//, /^tests\//];

type Kind = "source" | "test" | "docs" | "excluded";

function fileKind(path: string): Kind {
  if (EXCLUDED.some((pattern) => pattern.test(path))) return "excluded";
  if (TEST.some((pattern) => pattern.test(path))) return "test";
  if (path.endsWith(".md")) return "docs";
  return "source";
}

interface Check {
  name?: string;
  context?: string;
  conclusion?: string | null;
  status?: string;
  state?: string;
  startedAt?: string;
}

const checkName = ({ name, context }: Check) => name ?? context ?? "check";

const checkLine = (check: Check) => {
  const result = [check.conclusion, check.state, check.status].find(
    (value) => typeof value === "string" && value !== "",
  );
  return `${checkName(check)}=${result ?? "PENDING"}`;
};

function latestChecks(checks: readonly Check[]) {
  const latest = new Map<string, Check>();
  for (const check of checks) {
    const seen = latest.get(checkName(check));
    if (!seen || (check.startedAt ?? "") >= (seen.startedAt ?? ""))
      latest.set(checkName(check), check);
  }
  return [...latest.values()].map(checkLine).join(", ");
}

interface PullRequest {
  number: number;
  title: string;
  state: string;
  url: string;
  headRefOid: string;
  body: string;
  files: { path: string; additions: number; deletions: number }[];
  statusCheckRollup: Check[];
}

interface Issue {
  title: string;
  state: string;
  body: string;
}

function filesSection(files: PullRequest["files"]) {
  let net = 0;
  const lines = files.map(({ path, additions, deletions }) => {
    const kind = fileKind(path);
    if (kind === "source") net += additions - deletions;
    return `${kind.padEnd(8)} +${String(additions)} -${String(deletions)} ${path}`;
  });
  return [...lines, `Net source lines (split rule ~400): ${String(net)}`];
}

function reviewDiff(diff: string) {
  const blocks = diff.split(/^(?=diff --git )/m).filter(Boolean);
  const kept: string[] = [];
  const omitted: string[] = [];
  for (const block of blocks) {
    const path = /^diff --git a\/\S+ b\/(\S+)/.exec(block)?.[1] ?? "";
    if (fileKind(path) === "excluded") omitted.push(path);
    else kept.push(block);
  }
  return { kept: kept.join(""), omitted };
}

export function prContext(selector: string, runner: Runner): Outcome {
  try {
    const pr = JSON.parse(
      runner.text("gh", [
        ...["pr", "view", selector, "--repo", repo, "--json"],
        "number,title,state,url,headRefOid,body,files,statusCheckRollup",
      ]),
    ) as PullRequest;
    const linked = /^Complete Bloom issue: #(\d+)[ \t]*\r?$/m.exec(
      pr.body,
    )?.[1];
    const issue = linked
      ? (JSON.parse(
          runner.text("gh", [
            ...["issue", "view", linked, "--repo", repo],
            ...["--json", "title,state,body"],
          ]),
        ) as Issue)
      : undefined;
    const { kept, omitted } = reviewDiff(
      runner.text("gh", ["pr", "diff", String(pr.number), "--repo", repo]),
    );
    const sections = [
      `# PR #${String(pr.number)}: ${pr.title}`,
      `${pr.state} ${pr.url}\nHead commit: ${pr.headRefOid}`,
      `## Checks\n${latestChecks(pr.statusCheckRollup) || "none"}`,
      `## Files\n${filesSection(pr.files).join("\n")}`,
      issue && linked
        ? `## Issue #${linked} (${issue.state}): ${issue.title}\n\n${issue.body.trim()}`
        : "## Issue\nNo `Complete Bloom issue: #<n>` line in the description.",
      `## Description\n\n${pr.body.trim()}`,
      `## Diff${omitted.length ? `\nOmitted: ${omitted.join(", ")}` : ""}\n\n${kept.trim()}`,
    ];
    return { status: 0, stdout: sections.join("\n\n") };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([selector, ...rest]) =>
    !selector || selector.startsWith("-") || rest.length
      ? failed(new Error(usage))
      : prContext(selector, systemRunner),
  );
}
