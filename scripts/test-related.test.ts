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
import { relatedTests, testRelated, withReaders } from "./test-related.ts";

const recording = (path: string, subject?: string) =>
  `import { mkdirSync, writeFileSync } from "node:fs";
${subject ? `import { value } from "${subject}";\n` : ""}test("runs", () => {
  ${subject ? 'expect(value).toBeTypeOf("number");\n  ' : ""}mkdirSync("ran", { recursive: true });
  writeFileSync("ran/" + ${JSON.stringify(path.replaceAll("/", "__"))}, "");
});
`;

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
  "tests/worker-serves-web.test.ts": recording(
    "tests/worker-serves-web.test.ts",
  ),
};

const cwd = realpathSync(mkdtempSync(join(tmpdir(), "bloom-test-related-")));
for (const [file, content] of Object.entries(fixture)) {
  mkdirSync(dirname(join(cwd, file)), { recursive: true });
  writeFileSync(join(cwd, file), content);
}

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
});

test("adds the cross-layer Worker test for a Worker file to another file's own test (spawns Vitest)", () => {
  expect(ran(["packages/two/src/two.ts", "apps/api/src/index.ts"])).toEqual([
    "packages/two/src/two.test.ts",
    "tests/worker-serves-web.test.ts",
  ]);
});

test.each([
  ["scripts/eslint/no-comments.ts", "scripts/eslint-no-comments.test.ts"],
  ["eslint.config.js", "scripts/eslint-boundaries.test.ts"],
  [".github/workflows/verify.yml", "scripts/merge-check.test.ts"],
  [".github/workflows/audit.yml", "scripts/dependency-policy.test.ts"],
  ["commitlint.config.ts", "scripts/commitlint.test.ts"],
  ["outbound.json", "scripts/outbound-check.test.ts"],
  ["package.json", "scripts/help.test.ts"],
  ["apps/web/package.json", "scripts/dependency-policy.test.ts"],
  ["pnpm-workspace.yaml", "scripts/merge-check.test.ts"],
  ["docs/dependencies.md", "scripts/dependency-policy.test.ts"],
  ["apps/api/migrations/0001_a.sql", "scripts/accounts-sql.test.ts"],
  ["apps/web/index.html", "tests/worker-serves-web.test.ts"],
  ["apps/web/src/app/app.css", "apps/web/src/app/tokens.test.ts"],
  ["apps/web/lab/vite.config.ts", "scripts/lab-server.test.ts"],
  ["scripts/artifact-hash.sh", "scripts/artifact-hash.test.ts"],
  ["apps/api/wrangler.jsonc", "scripts/verify-seeds.test.ts"],
])("maps %s, which a test reads from disk, to %s", (file, reader) => {
  expect(withReaders([file])).toContain(reader);
});

test("selects a test of every project for the root Vitest config", () => {
  expect(withReaders(["vitest.config.ts"])).toEqual(
    expect.arrayContaining([
      "scripts/test-related.test.ts",
      "tests/worker-serves-web.test.ts",
      "apps/web/src/app/tokens.test.ts",
      "packages/domain/src/calendar-date.test.ts",
      "apps/api/src/store/migrations.test.ts",
    ]),
  );
});

test("does not select every test for a changed package.json", async () => {
  expect(
    await relatedTests(["package.json", "packages/one/src/one.ts"], cwd),
  ).toEqual(["packages/one/src/one.test.ts", "scripts/one-tool.test.ts"]);
});

test("rejects a call without files with its usage", () => {
  const outcome = testRelated([], { cwd, stdio: "pipe" });
  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/^Usage: pnpm test:related <files...>/);
});
