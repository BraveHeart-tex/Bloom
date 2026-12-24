import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:context <pr number|url|branch>
       pnpm pr:context <pr number|url|branch> --diff [path...]

Prints what a pull request review reads first: the PR's title, state, head commit and check
conclusions; each changed file's +/- with its kind (source, test, docs or excluded) and the net
source lines the ~400-line split rule counts; the linked issue (\`Complete Bloom issue: #<n>\`)
with its body; the PR description; and the command that prints the diff.

--diff prints the diff alone, limited to the named files or folders if any, without excluded
files, which are named instead. A path that matches no changed file fails. Excluded:
pnpm-lock.yaml, dist/, *.snap, scripts/fixtures/ and generated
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

const covers = (named: string, path: string) =>
  path === named || path.startsWith(`${named.replace(/\/$/, "")}/`);

export function prDiff(
  selector: string,
  paths: readonly string[],
  runner: Runner,
): Outcome {
  try {
    const files = runner
      .text("gh", ["pr", "diff", selector, "--repo", repo])
      .split(/^(?=diff --git )/m)
      .filter(Boolean)
      .map((block) => ({
        block,
        path: /^diff --git a\/\S+ b\/(\S+)/.exec(block)?.[1] ?? "",
      }));
    const unmatched = paths.filter(
      (named) => !files.some(({ path }) => covers(named, path)),
    );
    if (unmatched.length)
      return failed(
        new Error(`No changed file matches: ${unmatched.join(", ")}`),
      );
    const kept: string[] = [];
    const omitted: string[] = [];
    for (const { block, path } of files) {
      if (paths.length && !paths.some((named) => covers(named, path))) continue;
      if (fileKind(path) === "excluded") omitted.push(path);
      else kept.push(block);
    }
    const header = omitted.length ? `Omitted: ${omitted.join(", ")}\n\n` : "";
    return { status: 0, stdout: `${header}${kept.join("")}`.trim() };
  } catch (error) {
    return failed(error);
  }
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
    const sections = [
      `# PR #${String(pr.number)}: ${pr.title}`,
      `${pr.state} ${pr.url}\nHead commit: ${pr.headRefOid}`,
      `## Checks\n${latestChecks(pr.statusCheckRollup) || "none"}`,
      `## Files\n${filesSection(pr.files).join("\n")}`,
      issue && linked
        ? `## Issue #${linked} (${issue.state}): ${issue.title}\n\n${issue.body.trim()}`
        : "## Issue\nNo `Complete Bloom issue: #<n>` line in the description.",
      `## Description\n\n${pr.body.trim()}`,
      `Diff, limited to any files or folders added at the end: pnpm -s pr:context ${String(pr.number)} --diff`,
    ];
    return { status: 0, stdout: sections.join("\n\n") };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([selector, flag, ...paths]) => {
    if (!selector || selector.startsWith("-")) return failed(new Error(usage));
    if (flag === undefined) return prContext(selector, systemRunner);
    if (flag === "--diff") return prDiff(selector, paths, systemRunner);
    return failed(new Error(usage));
  });
}
