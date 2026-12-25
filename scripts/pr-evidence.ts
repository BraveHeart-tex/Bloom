import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import {
  changedFiles,
  NET_SOURCE_LIMIT,
  netSourceLines,
} from "./lib/pr-size.ts";
import { MAINTENANCE, setStatus } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm pr:evidence --title <PR title> --body-file <path>
         [--base <branch>] [--maintenance]
       pnpm pr:evidence --size [--base <branch>]

Validates a PR title and body before \`gh pr create\` (ADR 0010): exactly one
\`Complete Bloom issue: #<n>\` line, a nonempty \`## Evidence\` section whose \`Head commit:\` line
names the local HEAD, no TODO, no closing keywords and no attribution lines. Evidence entries are
issue comments (docs/agents/evidence.md); the section links them. Prints the net source lines
from the merge base with origin/main, counted as \`pnpm pr:context\` does, and fails above
${String(NET_SOURCE_LIMIT)} unless the body has a \`Size exception: <reason>\` line. On success sets the issue's Bloom
Project Status to In Review.

  --base <branch> count the size from the merge base with this git ref instead of origin/main:
                  a stacked PR's lower branch, such as origin/feat/issue-1-lower
  --size          only count the committed net source lines, before a description exists: fails
                  above the limit, validates nothing else and changes no Status
  --maintenance   a PR under the pinned maintenance issue (#${String(MAINTENANCE)}), which never closes: the
                  title names (#${String(MAINTENANCE)}), the body has no completion line and needs no
                  Evidence section, and no Status changes. The TODO, closing keyword,
                  attribution and size checks still apply.`;

const COMPLETION = /^Complete Bloom issue: #([1-9]\d*)$/;
const CANDIDATE = /^\s*complete\s+bloom\s+issue\b/i;
const SIZE_EXCEPTION = /^Size exception:[ \t]*\S/;
const CLOSING_KEYWORD_REFERENCE =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+#\d+|#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/i;
const ATTRIBUTION =
  /^(?:Co-Authored-By[ \t]*:|(?:\p{RGI_Emoji}\s*)*Generated[ \t]+with\b)/iv;

export function declaredIssue(
  lines: readonly string[],
): { issue: number } | { defect: string } | undefined {
  const candidates = lines.filter((line) => CANDIDATE.test(line));
  if (!candidates.length) return undefined;
  const issue =
    candidates.length === 1
      ? COMPLETION.exec(candidates[0] ?? "")?.[1]
      : undefined;
  if (issue) return { issue: Number(issue) };
  const found = candidates.filter((line) => COMPLETION.test(line)).length;
  return {
    defect: `Expected exactly one \`Complete Bloom issue: #<n>\` line, found ${String(found)}.`,
  };
}

function hygiene(title: string, body: string) {
  if (!title.trim() || /[\r\n]/.test(title))
    return "PR title must be one nonempty line.";
  const text = `${title}\n${body}`;
  if (/\bTODO\b/.test(text)) return "Replace every TODO in the title and body.";
  const closing = CLOSING_KEYWORD_REFERENCE.exec(text);
  if (closing)
    return `Remove closing keywords such as \`${closing[0]}\`; closeout on merge closes the issue.`;
  const lines = [title, ...body.split(/\r?\n/)];
  if (lines.some((line) => ATTRIBUTION.test(line.trimStart())))
    return "Remove attribution lines such as Co-Authored-By or Generated with.";
  return undefined;
}

function checkMaintenance({ title, body }: { title: string; body: string }) {
  const defect = hygiene(title, body);
  if (defect) return defect;
  if (!title.includes(`(#${String(MAINTENANCE)})`))
    return `A maintenance PR title names (#${String(MAINTENANCE)}), as in chore(#${String(MAINTENANCE)}): subject.`;
  if (body.split(/\r?\n/).some((line) => CANDIDATE.test(line)))
    return `Remove the \`Complete Bloom issue\` line: #${String(MAINTENANCE)} stays open.`;
  return undefined;
}

function check({ title, body }: { title: string; body: string }, head: string) {
  const lines = body.split(/\r?\n/);

  const declared = declaredIssue(lines) ?? {
    defect: "Expected exactly one `Complete Bloom issue: #<n>` line, found 0.",
  };
  if ("defect" in declared) return declared;

  const range = evidenceRange(lines);
  if (!range) return { defect: "Missing ## Evidence section." };
  const evidence = lines.slice(range.start, range.end);
  if (!evidence.some((line) => line.trim()))
    return { defect: "The ## Evidence section is empty." };
  const heads = evidence.filter((line) => line.startsWith("Head commit:"));
  const named =
    heads.length === 1
      ? (heads[0] ?? "").slice("Head commit:".length).trim()
      : undefined;
  if (named === undefined) {
    return {
      defect: `## Evidence must have one \`Head commit:\` line naming HEAD ${head}, found ${String(heads.length)}.`,
    };
  }
  if (named !== head) {
    return {
      defect: `## Evidence names Head commit ${named}, but HEAD is ${head}. Run pnpm pr:evidence-head after pushing.`,
    };
  }

  const defect = hygiene(title, body);
  if (defect) return { defect };
  return declared;
}

function checkSize(body: string, runner: Runner, base?: string) {
  const net = netSourceLines(changedFiles(runner, base));
  const count = `Net source lines (limit ${String(NET_SOURCE_LIMIT)}): ${String(net)}`;
  const excepted = body
    .split(/\r?\n/)
    .some((line) => SIZE_EXCEPTION.test(line));
  return net > NET_SOURCE_LIMIT && !excepted
    ? {
        defect: `${count}. Split the PR, or add a \`Size exception: <reason>\` line to the description.`,
      }
    : { count };
}

export function reportSize(runner: Runner, base?: string): Outcome {
  try {
    const size = checkSize("", runner, base);
    return "defect" in size
      ? { status: 1, stderr: size.defect }
      : { status: 0, stdout: size.count };
  } catch (error) {
    return failed(error);
  }
}

export function validateHandoff(
  pr: { title: string; body: string },
  runner: Runner,
  {
    maintenance = false,
    base,
  }: { maintenance?: boolean | undefined; base?: string | undefined } = {},
): Outcome {
  try {
    if (maintenance) {
      const defect = checkMaintenance(pr);
      if (defect) return { status: 1, stderr: defect };
      const size = checkSize(pr.body, runner, base);
      if ("defect" in size) return { status: 1, stderr: size.defect };
      return {
        status: 0,
        stdout: `Maintenance PR title and body validated. #${String(MAINTENANCE)} stays open; no Status changed.\n${size.count}`,
      };
    }
    const head = runner.text("git", ["rev-parse", "HEAD"]).trim();
    const result = check(pr, head);
    if ("defect" in result) return { status: 1, stderr: result.defect };
    const size = checkSize(pr.body, runner, base);
    if ("defect" in size) return { status: 1, stderr: size.defect };
    setStatus(runner, result.issue, "In Review");
    return {
      status: 0,
      stdout: `PR title and evidence validated. #${String(result.issue)} Status set to In Review.\n${size.count}`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values, positionals } = parseArgs({
      args,
      options: {
        title: { type: "string" },
        "body-file": { type: "string" },
        base: { type: "string" },
        size: { type: "boolean" },
        maintenance: { type: "boolean" },
      },
      allowPositionals: true,
    });
    const { title, "body-file": bodyFile } = values;
    if (values.size && !positionals.length)
      return reportSize(systemRunner, values.base);
    if (title === undefined || bodyFile === undefined || positionals.length) {
      return failed(new Error(usage));
    }
    return validateHandoff(
      { title, body: readFileSync(bodyFile, "utf8") },
      systemRunner,
      { maintenance: values.maintenance, base: values.base },
    );
  });
}
