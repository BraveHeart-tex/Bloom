import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { setStatus } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:evidence --title <PR title> --body-file <path>

Validates a PR title and body before \`gh pr create\` (ADR 0008, when a PR is requested): exactly one
\`Complete Bloom issue: #<n>\` line, a nonempty \`## Evidence\` section whose \`Head commit:\` line
names the local HEAD, no TODO, no closing keywords and no attribution lines. Evidence entries are
issue comments (docs/agents/evidence.md); the section links them. On success sets the issue's
Bloom Project Status to In Review.`;

const COMPLETION = /^Complete Bloom issue: #([1-9]\d*)$/;
// GitHub's closing keywords followed by an issue reference: #n, owner/repo#n or an issue URL.
const CLOSING =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+#\d+|#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/i;
const ATTRIBUTION =
  /^(?:Co-Authored-By[ \t]*:|(?:\p{RGI_Emoji}\s*)*Generated[ \t]+with\b)/iv;

/** The defect that stops this PR's handoff, or the issue number it completes. */
function check({ title, body }: { title: string; body: string }, head: string) {
  if (!title.trim() || /[\r\n]/.test(title))
    return { defect: "PR title must be one nonempty line." };
  const lines = body.split(/\r?\n/);

  const completions = lines.filter((line) =>
    line.startsWith("Complete Bloom issue:"),
  );
  const issue =
    completions.length === 1
      ? COMPLETION.exec(completions[0] ?? "")?.[1]
      : undefined;
  if (!issue) {
    const found = completions.filter((line) => COMPLETION.test(line)).length;
    return {
      defect: `Expected exactly one \`Complete Bloom issue: #<n>\` line, found ${String(found)}.`,
    };
  }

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
  const closing = CLOSING.exec(text);
  if (closing) {
    return {
      defect: `Remove closing keywords such as \`${closing[0]}\`; pnpm issue:finish closes the issue.`,
    };
  }
  if ([title, ...lines].some((line) => ATTRIBUTION.test(line.trimStart()))) {
    return {
      defect:
        "Remove attribution lines such as Co-Authored-By or Generated with.",
    };
  }
  return { issue: Number(issue) };
}

/** Validates a PR's title and body for handoff and, when valid, sets its issue In Review. */
export function validateHandoff(
  pr: { title: string; body: string },
  runner: Runner,
): Outcome {
  try {
    const head = runner.text("git", ["rev-parse", "HEAD"]).trim();
    const result = check(pr, head);
    if (result.defect !== undefined)
      return { status: 1, stderr: result.defect };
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
