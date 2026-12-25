import { appendFileSync } from "node:fs";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { classifyDiff } from "./verify-mode.ts";

export const usage = `Usage: pnpm deploy:guard current <sha> <main>
       pnpm deploy:guard push <before> <sha>

The deploy guard (docs/deployment.md, under Ordering and locking). \`current\` exits 0 only when
<sha> is an ancestor of <main>, current main, and every commit after it adds or edits only the
allowlisted Markdown that \`pnpm verify:mode\` uses; a runtime change (even one reverted later), a
missing or unreadable history, a merge or empty commit and a malformed SHA exit 1 before any
deploy changes anything. \`push\` prints whether a push to main deploys and appends
deploy=true|false to GITHUB_OUTPUT when it is set: false only when every commit in <before>..<sha>
is allowlisted Markdown. Needs no installed dependencies.`;

const sha = /^[0-9a-f]{40}$/;
const zero = "0".repeat(40);

interface Refs {
  sha: string | undefined;
  main: string | undefined;
}

interface Verdict {
  allowed: boolean;
  reason: string;
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

function markdownSince(from: string, to: string, runner: Runner): Verdict {
  try {
    const commits = runner
      .text("git", ["rev-list", "--reverse", `${from}..${to}`])
      .split("\n")
      .filter(Boolean);
    if (commits.length === 0)
      return {
        allowed: false,
        reason: `no commits listed between ${from} and ${to}`,
      };
    for (const commit of commits) {
      const { mode, reason } = classifyDiff(
        runner.text("git", [
          "diff-tree",
          "-r",
          "-z",
          "--raw",
          "-M",
          "--no-abbrev",
          "--no-commit-id",
          commit,
        ]),
      );
      if (mode !== "markdown")
        return { allowed: false, reason: `superseded by ${commit}: ${reason}` };
    }
    return {
      allowed: true,
      reason: `only allowlisted Markdown changed in ${String(commits.length)} commit(s) after ${from}`,
    };
  } catch (error) {
    return { allowed: false, reason: message(error).split("\n")[0] ?? "" };
  }
}

export function checkCurrent(refs: Refs, runner: Runner): Verdict {
  const { sha: target = "", main = "" } = refs;
  if (!sha.test(target) || !sha.test(main))
    return { allowed: false, reason: "expected two full commit SHAs" };
  try {
    runner.text("git", ["merge-base", "--is-ancestor", target, main]);
  } catch {
    return {
      allowed: false,
      reason: `${target} is not an ancestor of main ${main}, or its history is missing`,
    };
  }
  if (target === main)
    return { allowed: true, reason: `${main} is main's head` };
  return markdownSince(target, main, runner);
}

export function checkPush(
  { before, sha: head }: { before: string | undefined; sha: string },
  runner: Runner,
) {
  if (!sha.test(before ?? "") || before === zero)
    return {
      deploy: true,
      reason: "the push has no earlier main commit to compare",
    };
  const { allowed, reason } = markdownSince(before ?? "", head, runner);
  return { deploy: !allowed, reason };
}

export function runDeployGuard(
  args: readonly string[],
  env: Partial<Record<string, string>>,
  {
    runner,
    append,
  }: { runner: Runner; append: (path: string, line: string) => void },
): Outcome {
  const [command, first, second, ...rest] = args;
  if (rest.length > 0 || first === undefined || second === undefined)
    return { status: 2, stderr: usage };
  try {
    if (command === "current") {
      const { allowed, reason } = checkCurrent(
        { sha: first, main: second },
        runner,
      );
      return allowed
        ? {
            status: 0,
            stdout: `Deploy ${first} allowed at main ${second}: ${reason}`,
          }
        : {
            status: 1,
            stderr: `Deploy ${first} refused at main ${second}: ${reason}`,
          };
    }
    if (command === "push") {
      const { deploy, reason } = checkPush(
        { before: first, sha: second },
        runner,
      );
      if (env.GITHUB_OUTPUT)
        append(env.GITHUB_OUTPUT, `deploy=${String(deploy)}\n`);
      return {
        status: 0,
        stdout: `Deploy push ${second}: ${deploy ? "deploy" : "skip"} (${reason})`,
      };
    }
    return { status: 2, stderr: usage };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) =>
    runDeployGuard(args, process.env, {
      runner: systemRunner,
      append: (path, line) => {
        appendFileSync(path, line);
      },
    }),
  );
}
