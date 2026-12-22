import { lstatSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { commandRunner, type Runner } from "./lib/runner.ts";
import { runTool, type ToolOptions } from "./lib/tool.ts";

const usage = `Usage: pnpm lint:changed <base>

Checks the files that differ from <base> (a branch, tag or SHA, such as origin/main) in the
working tree, untracked files included and deleted files excluded: prettier --check on every one
Prettier knows, as pnpm format:check does, then ESLint on the JavaScript and TypeScript ones with
the same config and --max-warnings=0 as pnpm lint. Exits 0 when nothing changed or every check
passes. An iteration aid: pnpm verify stays the final gate.`;

const EXTENSIONS = new Set([".js", ".cjs", ".mjs", ".ts", ".tsx", ".jsx"]);
const lintable = (file: string) => EXTENSIONS.has(extname(file));

function matchesBase(
  runner: Runner,
  cwd: string,
  commit: string,
  file: string,
) {
  const stat = lstatSync(join(cwd, file), { throwIfNoEntry: false });
  if (!stat?.isFile()) return false;
  const [mode, blob] = runner
    .text("git", [
      "ls-tree",
      "--format=%(objectmode) %(objectname)",
      commit,
      "--",
      `:(literal)${file}`,
    ])
    .trim()
    .split(" ");
  if (mode !== "100644" && mode !== "100755") return false;
  const tracksMode = runner
    .text("git", [
      "config",
      "--type=bool",
      "--default=true",
      "--get",
      "core.filemode",
    ])
    .trim();
  if (
    tracksMode === "true" &&
    (mode === "100755") !== Boolean(stat.mode & 0o100)
  )
    return false;
  return runner.text("git", ["hash-object", "--", file]).trim() === blob;
}

function changedFiles(base: string, runner: Runner, cwd: string) {
  let commit: string;
  try {
    commit = runner
      .text("git", [
        "rev-parse",
        "--verify",
        "--end-of-options",
        `${base}^{commit}`,
      ])
      .trim();
  } catch {
    throw new Error(
      `"${base}" is not a commit. Pass a branch, tag or SHA, such as origin/main, and fetch it first if it is remote.`,
    );
  }
  const diff = runner
    .text("git", ["diff", "--name-status", "-z", "--no-renames", commit, "--"])
    .split("\0");
  const files = new Set(
    runner
      .text("git", ["ls-files", "--others", "--exclude-standard", "-z"])
      .split("\0"),
  );

  for (let index = 0; index + 1 < diff.length; index += 2) {
    const status = diff[index];
    const file = diff[index + 1];
    if (!file) continue;
    if (status !== "D") files.add(file);
    else if (files.has(file) && matchesBase(runner, cwd, commit, file))
      files.delete(file);
  }

  return [...files].filter(
    (file) =>
      file && statSync(join(cwd, file), { throwIfNoEntry: false })?.isFile(),
  );
}

export function lintChanged(
  args: readonly string[],
  {
    cwd = process.cwd(),
    stdio = "inherit",
    runner = commandRunner(cwd),
  }: ToolOptions & { runner?: Runner } = {},
): Outcome {
  const [base, ...rest] = args;
  if (!base || rest.length) return failed(new Error(usage));
  try {
    const files = changedFiles(base, runner, cwd).map((file) => `./${file}`);
    if (!files.length) return { status: 0 };
    const outcomes = [
      runTool(
        "prettier",
        ["--check", "--ignore-unknown", "--log-level=warn", "--", ...files],
        { cwd, stdio },
      ),
    ];
    const scripts = files.filter(lintable);
    if (scripts.length)
      outcomes.push(
        runTool(
          "eslint",
          ["--max-warnings=0", "--no-warn-ignored", "--", ...scripts],
          { cwd, stdio },
        ),
      );
    const joined = (key: "stdout" | "stderr") =>
      outcomes
        .map((outcome) => outcome[key])
        .filter(Boolean)
        .join("\n") || undefined;
    return {
      status: outcomes.some((outcome) => outcome.status !== 0) ? 1 : 0,
      ...(stdio === "pipe" && {
        stdout: joined("stdout"),
        stderr: joined("stderr"),
      }),
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => lintChanged(args));
}
