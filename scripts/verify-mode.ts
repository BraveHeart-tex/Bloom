import { appendFileSync } from "node:fs";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm verify:mode

Selects the verify workflow's mode for one run (docs/agents/verification.md, under Verify
modes) and prints \`Verify mode: <mode> (<reason>)\`. Selects markdown only for a pull_request
whose whole diff, merge base to head, adds or edits regular, non-executable .md files under
docs/ (except docs/dependencies.md, which a test reads), at .agents/skills/<skill>/SKILL.md, or
at the root README.md, GLOSSARY.md or AGENTS.md. A rename, copy, delete, type or mode change,
any other path, an empty or unreadable diff, a git failure and every run that is not a
pull_request select full. Reads GITHUB_EVENT_NAME, BASE_SHA and HEAD_SHA; appends mode=<mode>
to GITHUB_OUTPUT when it is set. Needs no installed dependencies.`;

type Mode = "full" | "markdown";

interface Selection {
  mode: Mode;
  reason: string;
}

const allowlist = [
  /^docs\/(?:[^/]+\/)*[^/]+\.md$/,
  /^\.agents\/skills\/[^/]+\/SKILL\.md$/,
  /^(?:README|GLOSSARY|AGENTS)\.md$/,
];
const excluded = new Set(["docs/dependencies.md"]);
const regular = "100644";
const sha = /^[0-9a-f]{40}$/;

const allowed = (path: string) =>
  !excluded.has(path) && allowlist.some((pattern) => pattern.test(path));

const full = (reason: string): Selection => ({ mode: "full", reason });

export function classifyDiff(raw: string): Selection {
  if (raw === "") return full("empty diff");
  if (!raw.endsWith("\0")) return full("truncated diff");
  const tokens = raw.slice(0, -1).split("\0");
  let files = 0;
  for (let index = 0; index < tokens.length; index += 2) {
    const header = tokens[index] ?? "";
    const path = tokens[index + 1];
    const match = /^:(\d{6}) (\d{6}) [0-9a-f]+ [0-9a-f]+ ([A-Z])\d*$/.exec(
      header,
    );
    if (!match) return full(`unreadable diff entry ${JSON.stringify(header)}`);
    if (path === undefined) return full("unreadable diff");
    const [, from, to, status] = match;
    if (status === "A" ? from !== "000000" : status !== "M" || from !== regular)
      return full(`${status ?? ""} ${path}`);
    if (to !== regular)
      return full(`${path} is not a regular, non-executable file`);
    if (!allowed(path))
      return full(`${path} is outside the Markdown allowlist`);
    files += 1;
  }
  return {
    mode: "markdown",
    reason: `${String(files)} allowlisted Markdown file(s)`,
  };
}

export function selectMode(
  {
    event,
    base,
    head,
  }: {
    event: string | undefined;
    base: string | undefined;
    head: string | undefined;
  },
  runner: Runner,
): Selection {
  if (event !== "pull_request")
    return full(`${event ?? "an unnamed event"} runs verify in full`);
  if (!sha.test(base ?? "") || !sha.test(head ?? ""))
    return full("pull request base or head unavailable");
  const pullHead = head ?? "";
  try {
    const mergeBase = runner
      .text("git", ["merge-base", base ?? "", pullHead])
      .trim();
    if (!sha.test(mergeBase)) return full("merge base unavailable");
    return classifyDiff(
      runner.text("git", [
        "diff",
        "--raw",
        "-z",
        "-M",
        "--no-abbrev",
        mergeBase,
        pullHead,
      ]),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return full(`git failed: ${message.split("\n")[0] ?? ""}`);
  }
}

export function runVerifyMode(
  env: Partial<Record<string, string>>,
  {
    runner,
    append,
  }: { runner: Runner; append: (path: string, line: string) => void },
): Outcome {
  try {
    const { mode, reason } = selectMode(
      { event: env.GITHUB_EVENT_NAME, base: env.BASE_SHA, head: env.HEAD_SHA },
      runner,
    );
    if (env.GITHUB_OUTPUT) append(env.GITHUB_OUTPUT, `mode=${mode}\n`);
    return { status: 0, stdout: `Verify mode: ${mode} (${reason})` };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, () =>
    runVerifyMode(process.env, {
      runner: systemRunner,
      append: (path, line) => {
        appendFileSync(path, line);
      },
    }),
  );
}
