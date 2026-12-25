import {
  changedFiles,
  changedGuardrails,
  declaredEntries,
} from "./commit-check.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { failedVerifySection, type VerifyCheck } from "./lib/failed-verify.ts";
import {
  type ChangedFile,
  fileKind,
  NET_SOURCE_LIMIT,
  netSourceLines,
} from "./lib/pr-size.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:context <pr number|url|branch>
       pnpm pr:context <pr number|url|branch> --diff [path...]

Prints what a pull request review reads first: the PR's title, state, head commit and check
conclusions; each changed file's +/- with its kind (source, test, docs or excluded) and the net
source lines the ~${String(NET_SOURCE_LIMIT)}-line split rule counts; the linked issue (\`Complete Bloom issue: #<n>\`)
with its body; the PR description; and the command that prints the diff.

A changed file is marked \`guardrail: declared\` or \`guardrail: undeclared\` when it is on the
guardrail list (docs/agents/verification.md, under Guardrail changes), by whether the
description's \`Guardrail changes:\` list names it, and \`high-risk\` when its path is one a review
stops on. \`unlisted\` is a marked path GitHub does not list, such as a rename's old path.

When the PR's latest \`verify\` run failed, it also prints the failing step, the end of its log and
each failure the log names: a test, or the check when it names no test. Each is marked by whether
the latest \`verify\` push run on main that was not cancelled fails the same way.

--diff prints the diff alone, limited to the named files or folders if any, without excluded
files, which are named instead. TypeScript, JavaScript and CSS files are printed without lines
where only the amount of whitespace changed, and named if nothing else did. A path that matches
no changed file fails. Excluded: pnpm-lock.yaml, dist/, *.snap, scripts/fixtures/ and generated
apps/api/worker-configuration.d.ts.

Both fetch the PR's head and base commits from origin, so \`git show <head>:<path>\` works; no
branch or file in the working tree changes.`;

interface Check extends VerifyCheck {
  name?: string;
  context?: string;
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

interface Commits {
  headRefOid: string;
  baseRefOid: string;
}

interface PullRequest extends Commits {
  number: number;
  title: string;
  state: string;
  url: string;
  body: string;
  files: ChangedFile[];
  statusCheckRollup: Check[];
}

interface Issue {
  title: string;
  state: string;
  body: string;
}

const covers = (named: string, path: string) =>
  path === named || path.startsWith(`${named.replace(/\/$/, "")}/`);

const HIGH_RISK = [
  "apps/api/migrations/",
  "apps/api/wrangler.jsonc",
  "outbound.json",
  "apps/api/src/security-headers.ts",
  "packages/contracts/",
  "apps/web/src/local/databases.ts",
  "docs/adr/",
  "docs/spec/",
];

type Range = readonly [mergeBase: string, head: string];

function fileMarks(body: string, range: Range, runner: Runner) {
  const changes = changedFiles(runner, ...range);
  const guardrails = new Set(changedGuardrails(runner, changes, range));
  const declared = declaredEntries(body, "Guardrail changes:");
  const marks = new Map<string, string>();
  for (const { path } of changes) {
    const names: string[] = [];
    if (guardrails.has(path))
      names.push(
        `guardrail: ${declared.has(path) ? "declared" : "undeclared"}`,
      );
    if (HIGH_RISK.some((named) => covers(named, path))) names.push("high-risk");
    if (names.length) marks.set(path, ` [${names.join(", ")}]`);
  }
  return marks;
}

function filesSection(
  { files, body }: PullRequest,
  range: Range,
  runner: Runner,
) {
  const marks = fileMarks(body, range, runner);
  const listed = new Set(files.map(({ path }) => path));
  return [
    ...files.map(
      ({ path, additions, deletions }) =>
        `${fileKind(path).padEnd(8)} +${String(additions)} -${String(deletions)} ${path}${marks.get(path) ?? ""}`,
    ),
    ...[...marks]
      .filter(([path]) => !listed.has(path))
      .map(([path, mark]) => `unlisted ${path}${mark}`),
    `Net source lines (split rule ~${String(NET_SOURCE_LIMIT)}): ${String(netSourceLines(files))}`,
  ];
}

const isCode = (path: string) => /\.(?:[cm]?[jt]sx?|css)$/.test(path);

function viewPr(selector: string, fields: string, runner: Runner): unknown {
  return JSON.parse(
    runner.text("gh", [
      ...["pr", "view", selector, "--repo", repo],
      ...["--json", `headRefOid,baseRefOid${fields}`],
    ]),
  );
}

function fetchRange(
  { headRefOid, baseRefOid }: Commits,
  runner: Runner,
): Range {
  runner.text("git", [
    ...["fetch", "origin", "--quiet", "--no-tags", "--no-write-fetch-head"],
    ...[headRefOid, baseRefOid],
  ]);
  const mergeBase = runner.text("git", ["merge-base", baseRefOid, headRefOid]);
  return [mergeBase.trim(), headRefOid];
}

function diffBlocks(
  from: string,
  to: string,
  options: readonly string[],
  runner: Runner,
) {
  return runner
    .text("git", ["diff-tree", "-p", "-M", ...options, from, to])
    .split(/^(?=diff --git )/m)
    .filter(Boolean)
    .map((block) => ({
      block,
      path: /^diff --git a\/\S+ b\/(\S+)/.exec(block)?.[1] ?? "",
    }));
}

export function prDiff(
  selector: string,
  paths: readonly string[],
  runner: Runner,
): Outcome {
  try {
    const commits = viewPr(selector, "", runner) as Commits;
    const [base, head] = fetchRange(commits, runner);
    const files = diffBlocks(base, head, [], runner);
    const codeBlocks = new Map(
      diffBlocks(base, head, ["-b"], runner).map(({ path, block }) => [
        path,
        block,
      ]),
    );
    const unmatched = paths.filter(
      (named) => !files.some(({ path }) => covers(named, path)),
    );
    if (unmatched.length)
      return failed(
        new Error(`No changed file matches: ${unmatched.join(", ")}`),
      );
    const kept: string[] = [];
    const omitted: string[] = [];
    const whitespaceOnly: string[] = [];
    for (const { block, path } of files) {
      if (paths.length && !paths.some((named) => covers(named, path))) continue;
      if (fileKind(path) === "excluded") omitted.push(path);
      else if (!isCode(path)) kept.push(block);
      else {
        const codeBlock = codeBlocks.get(path);
        if (codeBlock === undefined) whitespaceOnly.push(path);
        else kept.push(codeBlock);
      }
    }
    const named = (label: string, names: readonly string[]) =>
      names.length ? `${label}: ${names.join(", ")}\n\n` : "";
    const header =
      named("Omitted", omitted) +
      named("Only the amount of whitespace changed", whitespaceOnly);
    return { status: 0, stdout: `${header}${kept.join("")}`.trim() };
  } catch (error) {
    return failed(error);
  }
}

export function prContext(selector: string, runner: Runner): Outcome {
  try {
    const pr = viewPr(
      selector,
      ",number,title,state,url,body,files,statusCheckRollup",
      runner,
    ) as PullRequest;
    const range = fetchRange(pr, runner);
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
      ...failedVerifySection(pr.statusCheckRollup, runner),
      `## Files\n${filesSection(pr, range, runner).join("\n")}`,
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
