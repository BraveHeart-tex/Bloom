import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { setStatus } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:evidence --title <PR title> --body-file <path>

Validates a PR title and body before \`gh pr create\` (ADR 0010): exactly one
\`Complete Bloom issue: #<n>\` line, a nonempty \`## Evidence\` section whose \`Head commit:\` line
names the local HEAD, no TODO, no closing keywords and no attribution lines. Evidence entries are
issue comments (docs/agents/evidence.md); the section links them. On success sets the issue's
Bloom Project Status to In Review.`;

const COMPLETION = /^Complete Bloom issue: #([1-9]\d*)$/;
const CANDIDATE = /^\s*complete\s+bloom\s+issue\b/i;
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

function check({ title, body }: { title: string; body: string }, head: string) {
  if (!title.trim() || /[\r\n]/.test(title))
    return { defect: "PR title must be one nonempty line." };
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

  const text = `${title}\n${body}`;
  if (/\bTODO\b/.test(text))
    return { defect: "Replace every TODO in the title and body." };
  const closing = CLOSING_KEYWORD_REFERENCE.exec(text);
  if (closing) {
    return {
      defect: `Remove closing keywords such as \`${closing[0]}\`; closeout on merge closes the issue.`,
    };
  }
  if ([title, ...lines].some((line) => ATTRIBUTION.test(line.trimStart()))) {
    return {
      defect:
        "Remove attribution lines such as Co-Authored-By or Generated with.",
    };
  }
  return declared;
}

export function validateHandoff(
  pr: { title: string; body: string },
  runner: Runner,
): Outcome {
  try {
    const head = runner.text("git", ["rev-parse", "HEAD"]).trim();
    const result = check(pr, head);
    if ("defect" in result) return { status: 1, stderr: result.defect };
    setStatus(runner, result.issue, "In Review");
    return {
      status: 0,
      stdout: `PR title and evidence validated. #${String(result.issue)} Status set to In Review.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values, positionals } = parseArgs({
      args,
      options: { title: { type: "string" }, "body-file": { type: "string" } },
      allowPositionals: true,
    });
    const { title, "body-file": bodyFile } = values;
    if (title === undefined || bodyFile === undefined || positionals.length) {
      return failed(new Error(usage));
    }
    return validateHandoff(
      { title, body: readFileSync(bodyFile, "utf8") },
      systemRunner,
    );
  });
}
