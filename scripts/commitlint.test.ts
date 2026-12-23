import { fileURLToPath } from "node:url";
import lint from "@commitlint/lint";
import load from "@commitlint/load";
import { beforeAll, expect, test } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
let config: Awaited<ReturnType<typeof load>>;

beforeAll(async () => {
  config = await load({}, { cwd: root });
});

async function failingRules(message: string) {
  const { parserPreset, rules, plugins, defaultIgnores } = config;
  const { valid, errors } = await lint(message, rules, {
    parserOpts: parserPreset?.parserOpts as Record<string, unknown>,
    plugins,
    defaultIgnores: defaultIgnores !== false,
  });
  expect(valid).toBe(errors.length === 0);
  return errors.map(({ name }) => name);
}

const header = "feat(#12): add x";

test("accepts type(#n): subject", async () => {
  expect(await failingRules(`${header}\n`)).toEqual([]);
});

test.each([
  ["a missing scope", "feat: add x", "scope-empty"],
  ["a non-issue scope", "feat(web): add x", "issue-scope"],
  ["a Linear-style scope", "feat(FE-12): add x", "issue-scope"],
  ["a zero issue number", "feat(#0): add x", "issue-scope"],
  ["an unknown type", "feature(#12): add x", "type-enum"],
])("rejects %s", async (_, message, rule) => {
  expect(await failingRules(`${message}\n`)).toContain(rule);
});

test.each([
  `${header}\n\nCo-Authored-By: Fixture <fixture@example.com>`,
  `${header}\n\nSigned-off-by: Fixture <fixture@example.com>`,
  `${header}\n\nBody prose.\n\nReviewed-by: Fixture <fixture@example.com>`,
  `${header}\n\nGenerated with Example Tool`,
  `${header}\n\n🤖 Generated with [Example Tool](https://example.com)`,
  `${header}\n\nCo-Authored-By: Fixture <fixture@example.com>\n\nA later paragraph.`,
  "chore(#12): 1.2.3\n\nSigned-off-by: Fixture <fixture@example.com>",
])("rejects a trailer or attribution line in %j", async (message) => {
  expect(await failingRules(message)).toContain("no-trailers");
});

test("accepts body prose that quotes attribution and contains a label", async () => {
  expect(
    await failingRules(
      [
        header,
        "",
        "Context: local commit validation.",
        "",
        'The phrase "Generated with Example Tool" appears here as prose.',
        "",
      ].join("\n"),
    ),
  ).toEqual([]);
});
