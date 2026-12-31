import { globSync } from "node:fs";
import { relative, resolve } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { runTool, type ToolOptions } from "./lib/tool.ts";

export const usage = `Usage: pnpm test:related <files...>

Runs the tests that import the given source files, directly or through other modules, in every
Vitest project except tooling (pnpm check:quick and pnpm verify run those). Adds the listed tests
that read a file from disk instead, such as the Worker tests for files under apps/api/. A new test
that does so needs an entry in scripts/test-related.ts.
An iteration aid: pnpm verify stays the final gate.`;

const appTests = "{apps/web,packages/*}/src/**/*.test.{ts,tsx}";
const workerTests = "apps/api/src/**/*.test.ts";

const TESTS_OUTSIDE_IMPORT_GRAPH: [match: RegExp, ...tests: string[]][] = [
  [
    /^vitest\.config\.ts$/,
    "{scripts,tests}/**/*.test.ts",
    appTests,
    workerTests,
  ],
  [/^apps\/api\//, "tests/worker-serves-web.test.ts"],
  [/^apps\/api\/wrangler\.jsonc$/, "scripts/verify-seeds.test.ts"],
  [/^apps\/api\/(wrangler\.jsonc|vitest\.config\.ts)$/, workerTests],
  [
    /^apps\/api\/migrations\//,
    "scripts/accounts-sql.test.ts",
    "apps/api/src/store/migrations.test.ts",
  ],
  [
    /^apps\/web\/(public\/|index\.html$|vite\.config\.ts$|src\/pwa\/service-worker\.ts$)/,
    "tests/worker-serves-web.test.ts",
  ],
  [/^apps\/web\/src\/app\/app\.css$/, "apps/web/src/app/tokens.test.ts"],
  [/^apps\/web\/src\/test-support\/component-environment\.ts$/, appTests],
  [/^apps\/web\/lab\/[^/]+$/, "scripts/lab-server.test.ts"],
  [
    /^apps\/web\/browser-tests\/(design-check|frames-check|frames-outline|lab-check)\.ts$/,
    "scripts/help.test.ts",
    "scripts/frames-outline.test.ts",
  ],
  [/^(eslint\.config\.js$|scripts\/eslint\/)/, "scripts/eslint-*.test.ts"],
  [/^commitlint\.config\.ts$/, "scripts/commitlint.test.ts"],
  [/^outbound\.json$/, "scripts/outbound-check.test.ts"],
  [/^scripts\/artifact-hash\.sh$/, "scripts/artifact-hash.test.ts"],
  [/^package\.json$/, "scripts/help.test.ts"],
  [
    /^(.+\/)?package\.json$|^pnpm-workspace\.yaml$|^docs\/dependencies\.md$|^\.github\/workflows\/audit\.yml$/,
    "scripts/dependency-policy.test.ts",
  ],
  [/^pnpm-workspace\.yaml$/, "scripts/merge-check.test.ts"],
  [
    /^\.github\/workflows\//,
    "scripts/{issue-finish,merge-check,verify,verify-markdown}.test.ts",
  ],
];

export function withReaders(files: readonly string[], cwd = process.cwd()) {
  const readers = TESTS_OUTSIDE_IMPORT_GRAPH.flatMap(([match, ...tests]) =>
    files.some((file) => match.test(file)) ? globSync(tests, { cwd }) : [],
  );
  return [...new Set([...files, ...readers])];
}

export async function relatedTests(files: readonly string[], cwd: string) {
  const { createVitest } = await import("vitest/node");
  const vitest = await createVitest("test", {
    root: cwd,
    watch: false,
    related: withReaders(files, cwd),
    forceRerunTriggers: [],
  });
  try {
    const found = await vitest.getRelevantTestSpecifications();
    return [
      ...new Set(found.map(({ moduleId }) => relative(cwd, moduleId))),
    ].sort();
  } finally {
    await vitest.close();
  }
}

export function testRelated(
  args: readonly string[],
  { cwd = process.cwd(), stdio = "inherit" }: ToolOptions = {},
): Outcome {
  if (!args.length) return failed(new Error(usage));
  const files = withReaders(
    args.map((file) => relative(cwd, resolve(cwd, file))),
    cwd,
  );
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
