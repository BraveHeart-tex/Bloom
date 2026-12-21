import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Outcome } from "./cli.ts";

/** Where a tool runs, and whether its output streams to the terminal or comes back in the Outcome. */
export interface ToolOptions {
  cwd?: string;
  stdio?: "inherit" | "pipe";
}

const require = createRequire(import.meta.url);

/** The package behind each dev dependency command a recipe runs with Node. */
const packages = {
  eslint: "eslint",
  vitest: "vitest",
  commitlint: "@commitlint/cli",
} as const;

type Tool = keyof typeof packages;

/** The JavaScript file behind a dev dependency's command, such as eslint's `bin/eslint.js`. */
function binaryPath(name: Tool) {
  const manifest = require.resolve(`${packages[name]}/package.json`);
  const { bin } = JSON.parse(readFileSync(manifest, "utf8")) as {
    bin: string | Record<string, string>;
  };
  const file = typeof bin === "string" ? bin : bin[name];
  if (!file) throw new Error(`${name} declares no ${name} command`);
  return join(dirname(manifest), file);
}

/**
 * The environment without the variables Vitest sets in its workers, so a recipe started from a
 * test, such as its own, runs as it does from the command line.
 */
const withoutVitestVariables = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("VITEST")),
  );

/** Runs a dev dependency's command with Node, `input` on its stdin, and returns its exit status. */
export function runTool(
  name: Tool,
  args: readonly string[],
  { cwd, stdio = "inherit", input }: ToolOptions & { input?: string } = {},
): Outcome {
  const result = spawnSync(process.execPath, [binaryPath(name), ...args], {
    cwd,
    env: withoutVitestVariables(),
    encoding: "utf8",
    maxBuffer: 64 << 20,
    stdio: [input === undefined ? "ignore" : "pipe", stdio, stdio],
    ...(input === undefined ? {} : { input }),
  });
  if (result.error) throw result.error;
  if (result.signal)
    return { status: 1, stderr: `${name} terminated by ${result.signal}` };
  const status = result.status ?? 1;
  // Inherited output went straight to the terminal; spawnSync returns it only when piped.
  if (stdio === "inherit") return { status };
  return {
    status,
    stdout: result.stdout.trimEnd(),
    stderr: result.stderr.trimEnd(),
  };
}
