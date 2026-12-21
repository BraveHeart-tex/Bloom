import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { attributionLines } from "./lib/commit-message.ts";
import { commandRunner, type Runner } from "./lib/runner.ts";
import { runTool } from "./lib/tool.ts";

const usage = `Usage: pnpm commit:check <base> <head> [--body-file <path>]

Runs commitlint over every commit in <base>..<head> (merge commits excluded: their parents are
checked) and names each commit that breaks the commit convention in docs/agents/commits.md. CI
runs it on every push to main with the push's before and after SHAs, and on a pull request with
its base and head SHAs. --body-file also checks a pull request description, read from <path>,
for standalone attribution lines. Exits 1 when any commit or the description fails.`;

const root = fileURLToPath(new URL("..", import.meta.url));

/** How commitlint judged one message: its exit status and its report. */
type Lint = (message: string) => Outcome;

/** The repository's commitlint, run from its root so it loads commitlint.config.ts. */
const commitlint: Lint = (message) =>
  runTool("commitlint", [], { cwd: root, stdio: "pipe", input: message });

interface Options {
  cwd?: string;
  runner?: Runner;
  lint?: Lint;
  readFile?: (path: string) => string;
}

function parse(args: readonly string[]) {
  const positional: string[] = [];
  let bodyFile: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--body-file") {
      bodyFile = args[++index];
      if (!bodyFile) throw new Error(`--body-file needs a path.\n\n${usage}`);
    } else if (arg?.startsWith("-")) {
      throw new Error(`Unknown option ${arg}.\n\n${usage}`);
    } else if (arg) positional.push(arg);
  }
  const [base, head, ...rest] = positional;
  if (!base || !head || rest.length) throw new Error(usage);
  return { base, head, bodyFile };
}

function resolveCommit(runner: Runner, ref: string, name: string) {
  if (/^0+$/.test(ref))
    throw new Error(
      `${name} ${ref} is the null SHA: a push that creates a branch has no range. Pass the commit the range starts after.`,
    );
  try {
    return runner
      .text("git", [
        "rev-parse",
        "--verify",
        "--end-of-options",
        `${ref}^{commit}`,
      ])
      .trim();
  } catch {
    throw new Error(
      `${name} "${ref}" is not a commit here. Fetch it first, such as with a full-history checkout.`,
    );
  }
}

const indent = (text: string) =>
  text
    .trim()
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

/** Checks the commits in `<base>..<head>` and, with --body-file, a pull request description. */
export function checkCommits(
  args: readonly string[],
  {
    cwd = process.cwd(),
    runner = commandRunner(cwd),
    lint = commitlint,
    readFile = (path) => readFileSync(path, "utf8"),
  }: Options = {},
): Outcome {
  try {
    const { base, head, bodyFile } = parse(args);
    const range = `${resolveCommit(runner, base, "base")}..${resolveCommit(runner, head, "head")}`;
    const shas = runner
      .text("git", ["rev-list", "--reverse", "--no-merges", range])
      .split("\n")
      .filter(Boolean);

    const failures: string[] = [];
    for (const sha of shas) {
      const message = runner.text("git", [
        "show",
        "--no-patch",
        "--format=%B",
        sha,
      ]);
      const result = lint(message);
      if (result.status === 0) continue;
      const subject = message.split("\n", 1)[0] ?? "";
      failures.push(
        `${sha.slice(0, 12)} ${subject}\n${indent(`${result.stdout ?? ""}\n${result.stderr ?? ""}`)}`,
      );
    }

    const problems: string[] = [];
    if (failures.length)
      problems.push(
        `${String(failures.length)} of ${String(shas.length)} commits fail the commit convention (docs/agents/commits.md):\n\n${failures.join("\n\n")}`,
      );
    if (bodyFile !== undefined) {
      const lines = attributionLines(readFile(bodyFile));
      if (lines.length)
        problems.push(
          `The pull request description has standalone attribution lines. Remove them:\n${indent(lines.map((line) => line.trim()).join("\n"))}`,
        );
    }
    if (problems.length) return { status: 1, stderr: problems.join("\n\n") };
    return {
      status: 0,
      stdout:
        shas.length === 1
          ? "1 commit follows the commit convention."
          : `${String(shas.length)} commits follow the commit convention.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => checkCommits(args));
}
