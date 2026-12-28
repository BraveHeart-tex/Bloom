import { parseArgs } from "node:util";
import {
  changedFiles,
  changedGuardrails,
  declaredEntries,
} from "./commit-check.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { failedVerifySection, type VerifyCheck } from "./lib/failed-verify.ts";
import { cutUnchangedText } from "./lib/markdown-diff.ts";
import { outputPage, shellWord } from "./lib/output-page.ts";
import {
  type ChangedFile,
  fileKind,
  NET_SOURCE_LIMIT,
  netSourceLines,
} from "./lib/pr-size.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm pr:context <pr number|url|branch>
       pnpm pr:context <pr number|url|branch> --diff [path...]
       pnpm pr:context <pr number|url|branch> --show <path>[:from-to]...

Prints what a pull request review reads first: the PR's title as a Markdown link, its state, head
commit, the form of a link to a file line at that commit, and check conclusions; each changed
file's +/- with its kind (source, test, docs or excluded) and the net source lines the
~${String(NET_SOURCE_LIMIT)}-line split rule counts; the linked issue (\`Complete Bloom issue: #<n>\`) with its body;
the PR description; and the command that prints the diff.

A changed file is marked \`guardrail: declared\` or \`guardrail: undeclared\` when it is on the
guardrail list (docs/agents/guardrails.md), by whether the
description's \`Guardrail changes:\` list names it, and \`high-risk\` when its path is one a review
stops on. \`unlisted\` is a marked path GitHub does not list, such as a rename's old path.

When the PR's latest \`verify\` run failed, it also prints the failing step, the end of its log and
each failure the log names: a test, or the check when it names no test. Each is marked by whether
the latest \`verify\` push run on main that was not cancelled fails the same way.

--diff prints the diff alone, limited to the named files or folders if any, without excluded
files, which are named instead. TypeScript, JavaScript and CSS files are printed without lines
where only the amount of whitespace changed, and named if nothing else did. Markdown files are
printed with one unchanged line around each change, and long unchanged text inside a line is cut
to \`[... <characters> cut ...]\`; an added or removed word never is. A path that matches no
changed file fails. Excluded: pnpm-lock.yaml, dist/, *.snap, scripts/fixtures/ and generated
apps/api/worker-configuration.d.ts.

--show prints files, or lines from-to of them, with line numbers at the PR's head commit. With
several targets, a \`==> <target> <==\` line comes before each one's lines, and \`Not shown:\` lines
at the top name the targets that cannot be read. It fails when none can.

--diff and --show print less than 12,000 characters, with the command line pnpm prints above them. A
longer diff stops after a whole file where it can, and the last line is the command for the rest,
which adds --from <offset>. A page that starts inside a file names it.

All fetch the PR's head and base commits from origin, so \`git grep <pattern> <head>\` works; no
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

export interface Commits {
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

const isMarkdown = (path: string) => path.endsWith(".md");

export function viewPr(
  selector: string,
  fields: string,
  runner: Runner,
): unknown {
  return JSON.parse(
    runner.text("gh", [
      ...["pr", "view", selector, "--repo", repo],
      ...["--json", `headRefOid,baseRefOid${fields}`],
    ]),
  );
}

export function fetchRange(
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

const blockPath = (block: string) =>
  /^diff --git a\/\S+ b\/(\S+)/.exec(block)?.[1] ?? "";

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
      path: blockPath(block),
    }));
}

function continuedAt(diff: string, from: number) {
  if (!from || diff.startsWith("diff --git ", from)) return "";
  const file = diff
    .slice(0, from)
    .split(/^(?=diff --git )/m)
    .at(-1);
  const path = blockPath(file ?? "");
  if (!path) return "";
  const hunk = file?.split(/^(?=@@ )/m).at(-1) ?? "";
  const start = /^@@ -\S+ \+(\d+)/.exec(hunk)?.[1];
  if (start === undefined || diff.startsWith("@@ ", from))
    return `Continues ${path}.\n\n`;
  const passed = hunk
    .split("\n")
    .slice(1, -1)
    .filter((line) => !/^[-\\]/.test(line)).length;
  return `Continues ${path} at line ${String(Number(start) + passed)}.\n\n`;
}

const contextCommand = (selector: string, ...words: string[]) =>
  ["pnpm -s pr:context", ...[selector, ...words].map(shellWord)].join(" ");

export function prDiff(
  selector: string,
  paths: readonly string[],
  runner: Runner,
  from = 0,
): Outcome {
  try {
    const commits = viewPr(selector, "", runner) as Commits;
    const [base, head] = fetchRange(commits, runner);
    const files = diffBlocks(base, head, [], runner);
    const blocksWith = (option: string) =>
      new Map(
        diffBlocks(base, head, [option], runner).map(({ path, block }) => [
          path,
          block,
        ]),
      );
    const codeBlocks = blocksWith("-b");
    const markdownBlocks = blocksWith("-U1");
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
      else if (isMarkdown(path))
        kept.push(cutUnchangedText(markdownBlocks.get(path) ?? block));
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
    const diff = `${header}${kept.join("")}`.replace(/\n+$/, "");
    return {
      status: 0,
      stdout: outputPage(
        diff,
        from,
        contextCommand(selector, "--diff", ...paths),
        continuedAt(diff, from),
      ),
    };
  } catch (error) {
    return failed(error);
  }
}

function targetLines(target: string, head: string, runner: Runner) {
  const [, path = target, first = "1", last = "Infinity"] =
    /^(.+?)(?::(\d+)-(\d+))?$/.exec(target) ?? [];
  const lines = runner
    .text("git", ["cat-file", "blob", `${head}:${path}`])
    .replace(/\n$/, "")
    .split("\n");
  const start = Number(first);
  const shown = lines.slice(Math.max(0, start - 1), Number(last));
  if (start < 1 || !shown.length)
    throw new Error(
      `${path} has ${String(lines.length)} lines at ${head}, none of them in ${first}-${last}.`,
    );
  return shown
    .map((line, index) => `${String(start + index)}\t${line}`)
    .join("\n");
}

function continuedTarget(text: string, from: number) {
  if (!from || /^\n?==> /.test(text.slice(from, from + 5))) return "";
  const target = [...text.slice(0, from).matchAll(/^==> (.+) <==$/gm)].at(
    -1,
  )?.[1];
  return target ? `Continues ${target}.\n\n` : "";
}

export function prShow(
  selector: string,
  targets: readonly string[],
  runner: Runner,
  from = 0,
): Outcome {
  try {
    const [, head] = fetchRange(
      viewPr(selector, "", runner) as Commits,
      runner,
    );
    const shown: string[] = [];
    const causes: string[] = [];
    const notShown: string[] = [];
    for (const target of targets) {
      try {
        const lines = targetLines(target, head, runner);
        shown.push(targets.length > 1 ? `==> ${target} <==\n${lines}` : lines);
      } catch (error) {
        const cause = failed(error).stderr ?? "";
        causes.push(cause);
        notShown.push(`Not shown: ${target}: ${cause}`);
      }
    }
    if (!shown.length) return failed(new Error(causes.join("\n")));
    const text = [
      ...(notShown.length ? [notShown.join("\n")] : []),
      ...shown,
    ].join("\n\n");
    return {
      status: 0,
      stdout: outputPage(
        text,
        from,
        contextCommand(selector, "--show", ...targets),
        continuedTarget(text, from),
      ),
    };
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
      `# [PR #${String(pr.number)}: ${pr.title.replace(/[\\[\]]/g, "\\$&")}](${pr.url})`,
      `${pr.state}\nHead commit: ${pr.headRefOid}\nFile links: https://github.com/${repo}/blob/${pr.headRefOid}/<path>#L<line>`,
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

export function runPrContext(args: string[], runner: Runner): Outcome {
  const { values, positionals } = parseArgs({
    args,
    options: {
      diff: { type: "boolean", default: false },
      show: { type: "boolean", default: false },
      from: { type: "string" },
    },
    allowPositionals: true,
  });
  const [selector, ...paths] = positionals;
  const { diff, show } = values;
  const from = Number(values.from ?? 0);
  if (!selector || !Number.isInteger(from) || from < 0) return failed(usage);
  if (diff && !show) return prDiff(selector, paths, runner, from);
  if (show && !diff && paths.length)
    return prShow(selector, paths, runner, from);
  if (diff || show || paths.length) return failed(usage);
  return values.from === undefined
    ? prContext(selector, runner)
    : failed(usage);
}

if (import.meta.main)
  await runCli(usage, (args) => runPrContext(args, systemRunner));
