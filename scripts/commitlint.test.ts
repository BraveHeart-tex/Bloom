import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const cli = createRequire(import.meta.url).resolve("@commitlint/cli/cli.js");

/** Runs the repository's commitlint on `message`, as the commit hook and commit:check do. */
function lint(message: string) {
  return new Promise<{ status: number | null; output: string }>(
    (resolve, reject) => {
      const child = spawn(process.execPath, [cli], { cwd: root });
      let output = "";
      child.stdout.on("data", (chunk: Buffer) => (output += String(chunk)));
      child.stderr.on("data", (chunk: Buffer) => (output += String(chunk)));
      child.on("error", reject);
      child.on("close", (status) => {
        resolve({ status, output });
      });
      child.stdin.end(message);
    },
  );
}

const header = "feat(#12): add x";

test.concurrent("accepts type(#n): subject (spawns commitlint)", async () => {
  const { status, output } = await lint(`${header}\n`);
  expect(status, output).toBe(0);
});

test.concurrent.each([
  ["a missing scope", "feat: add x", "[scope-empty]"],
  ["a non-issue scope", "feat(web): add x", "[issue-scope]"],
  ["a Linear-style scope", "feat(FE-12): add x", "[issue-scope]"],
  ["a zero issue number", "feat(#0): add x", "[issue-scope]"],
  ["an unknown type", "feature(#12): add x", "[type-enum]"],
])("rejects %s (spawns commitlint)", async (_, message, rule) => {
  const { status, output } = await lint(`${message}\n`);
  expect(status, output).toBe(1);
  expect(output).toContain(rule);
});

test.concurrent.each([
  `${header}\n\nCo-Authored-By: Fixture <fixture@example.com>`,
  `${header}\n\nSigned-off-by: Fixture <fixture@example.com>`,
  `${header}\n\nBody prose.\n\nReviewed-by: Fixture <fixture@example.com>`,
  `${header}\n\nGenerated with Example Tool`,
  `${header}\n\n🤖 Generated with [Example Tool](https://example.com)`,
  `${header}\n\nCo-Authored-By: Fixture <fixture@example.com>\n\nA later paragraph.`,
  "chore(#12): 1.2.3\n\nSigned-off-by: Fixture <fixture@example.com>",
])(
  "rejects a trailer or attribution line in %j (spawns commitlint)",
  async (message) => {
    const { status, output } = await lint(message);
    expect(status, output).toBe(1);
    expect(output).toContain("[no-trailers]");
  },
);

test.concurrent(
  "accepts body prose that quotes attribution and contains a label (spawns commitlint)",
  async () => {
    const { status, output } = await lint(
      [
        header,
        "",
        "Context: local commit validation.",
        "",
        'The phrase "Generated with Example Tool" appears here as prose.',
        "",
      ].join("\n"),
    );
    expect(status, output).toBe(0);
  },
);
