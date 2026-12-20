import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { testRelated } from "./test-related.ts";

/**
 * A test that records its own path under `ran/` when it runs. With a subject it uses the subject's
 * export, so the import stays in the graph.
 */
const recording = (path: string, subject?: string) =>
  `import { mkdirSync, writeFileSync } from "node:fs";
${subject ? `import { value } from "${subject}";\n` : ""}test("runs", () => {
  ${subject ? 'expect(value).toBeTypeOf("number");\n  ' : ""}mkdirSync("ran", { recursive: true });
  writeFileSync("ran/" + ${JSON.stringify(path.replaceAll("/", "__"))}, "");
});
`;

/** A Vitest workspace shaped like Bloom's: an app project and a tooling project. */
const fixture = {
  "package.json": `{ "type": "module" }\n`,
  "vitest.config.js": `export default {
  test: {
    projects: [
      { test: { name: "tooling", globals: true, include: ["scripts/**/*.test.ts"] } },
      {
        test: {
          name: "app",
          globals: true,
          include: ["tests/**/*.test.ts", "packages/*/src/**/*.test.ts"],
        },
      },
    ],
  },
};
`,
  "packages/one/src/one.ts": "export const value = 1;\n",
  "packages/one/src/one.test.ts": recording(
    "packages/one/src/one.test.ts",
    "./one.ts",
  ),
  "packages/two/src/two.ts": "export const value = 2;\n",
  "packages/two/src/two.test.ts": recording(
    "packages/two/src/two.test.ts",
    "./two.ts",
  ),
  "scripts/one-tool.test.ts": recording(
    "scripts/one-tool.test.ts",
    "../packages/one/src/one.ts",
  ),
  "apps/api/src/index.ts": "export default {};\n",
  // Reaches the Worker through its wrangler config, outside the import graph.
  "tests/worker-serves-web.test.ts": recording(
    "tests/worker-serves-web.test.ts",
  ),
};

const cwd = realpathSync(mkdtempSync(join(tmpdir(), "bloom-test-related-")));
for (const [file, content] of Object.entries(fixture)) {
  mkdirSync(dirname(join(cwd, file)), { recursive: true });
  writeFileSync(join(cwd, file), content);
}

/** The test files that ran, sorted. */
function ran(files: string[]) {
  const outcome = testRelated(files, { cwd, stdio: "pipe" });
  expect(outcome.status, outcome.stderr).toBe(0);
  const ran = join(cwd, "ran");
  if (!existsSync(ran)) return [];
  const recorded = readdirSync(ran).map((name) => name.replaceAll("__", "/"));
  rmSync(ran, { recursive: true });
  return recorded.sort();
}

afterAll(() => {
  rmSync(cwd, { recursive: true, force: true });
});

test("runs only the app tests that import a given file (spawns Vitest)", () => {
  expect(ran(["packages/one/src/one.ts"])).toEqual([
    "packages/one/src/one.test.ts",
  ]);
  expect(ran(["packages/two/src/two.ts"])).toEqual([
    "packages/two/src/two.test.ts",
  ]);
});

test("adds the cross-layer Worker test for a Worker file (spawns Vitest)", () => {
  expect(ran(["apps/api/src/index.ts"])).toEqual([
    "tests/worker-serves-web.test.ts",
  ]);
});

test("rejects a call without files with its usage", () => {
  const outcome = testRelated([], { cwd, stdio: "pipe" });
  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/^Usage: pnpm test:related <files...>/);
});
