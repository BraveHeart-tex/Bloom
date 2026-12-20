import { relative, resolve } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { runTool, type ToolOptions } from "./lib/tool.ts";

const usage = `Usage: pnpm test:related <files...>

Runs the tests that import the given source files, directly or through other modules, in every
Vitest project except tooling (pnpm verify runs the tooling tests in full). Adds cross-layer tests
that reach a file outside the import graph, such as the Worker tests for files under apps/api/.
An iteration aid: pnpm verify stays the final gate.`;

/** Tests that exercise matching files without importing them. */
const CROSS_LAYER: [match: RegExp, test: string][] = [
  // The Worker harness loads apps/api through its wrangler config.
  [/^apps\/api\//, "tests/worker-serves-web.test.ts"],
];

/** Runs the recipe in `cwd`, the current directory by default. */
export function testRelated(
  args: readonly string[],
  { cwd = process.cwd(), stdio = "inherit" }: ToolOptions = {},
): Outcome {
  if (!args.length) return failed(new Error(usage));
  const files = args.map((file) => relative(cwd, resolve(cwd, file)));
  for (const [match, test] of CROSS_LAYER)
    if (files.some((file) => match.test(file)) && !files.includes(test))
      files.push(test);
  try {
    return runTool(
      "vitest",
      ["related", "--run", "--project", "!tooling", ...files],
      { cwd, stdio },
    );
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => testRelated(args));
}
