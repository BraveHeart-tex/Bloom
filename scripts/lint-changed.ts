import { lstatSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { commandRunner, type Runner } from "./lib/runner.ts";
import { runTool, type ToolOptions } from "./lib/tool.ts";

const usage = `Usage: pnpm lint:changed <base>

Lints the JavaScript and TypeScript files that differ from <base> (a branch, tag or SHA, such as
origin/main) in the working tree, untracked files included and deleted files excluded, with the
same ESLint config and --max-warnings=0 as pnpm lint. Exits 0 when no such file changed. An
iteration aid: pnpm verify stays the final gate.`;

const EXTENSIONS = new Set([".js", ".cjs", ".mjs", ".ts", ".tsx", ".jsx"]);
const lintable = (file: string) => EXTENSIONS.has(extname(file));

/** Whether `file` in the working tree is a regular file with the same content and mode as at `commit`. */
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

/** The lintable files that differ from `base`, as paths relative to `cwd`. */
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
    if (!file || !lintable(file)) continue;
    if (status !== "D") files.add(file);
    // A staged removal can leave an untracked copy identical to the base.
    else if (files.has(file) && matchesBase(runner, cwd, commit, file))
      files.delete(file);
  }

  return [...files].filter(
    (file) =>
      lintable(file) &&
      statSync(join(cwd, file), { throwIfNoEntry: false })?.isFile(),
  );
}

/** Runs the recipe in `cwd`, the current directory by default, with git through `runner`. */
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
    const files = changedFiles(base, runner, cwd);
    if (!files.length) return { status: 0 };
    return runTool(
      "eslint",
      [
        "--max-warnings=0",
        "--no-warn-ignored",
        "--",
        ...files.map((file) => `./${file}`),
      ],
      { cwd, stdio },
    );
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => lintChanged(args));
}
