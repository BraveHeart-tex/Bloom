import { join } from "node:path";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");

const eslint = new ESLint({
  cwd: root,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
    linterOptions: { reportUnusedDisableDirectives: "off" },
  },
  ruleFilter: ({ ruleId }) => ruleId === "bloom/no-comments",
});

beforeAll(async () => {
  await eslint.lintText("export {};\n", {
    filePath: join(root, "packages/domain/src/index.ts"),
  });
});

async function messages(path: string, source: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, {
    filePath: join(root, path),
    warnIgnored: true,
  });
  if (result === undefined) {
    throw new Error(`no lint result for ${path}`);
  }
  return result.messages.map(
    (message) => `${message.ruleId ?? "fatal"}: ${message.message}`,
  );
}

const governed = [
  "scripts/lib/runner.ts",
  "scripts/eslint/no-comments.ts",
  "apps/web/src/features/today/today.tsx",
  "apps/api/src/index.ts",
  "packages/domain/src/cycles/summary.ts",
  "packages/domain/src/cycles/summary.test.ts",
  "tests/worker-serves-web.test.ts",
  "vitest.config.ts",
];

const comments = [
  "// Narration of the next line.\nexport const a = 1;\n",
  "export const a = 1; // trailing note\n",
  "/* A block comment. */\nexport const a = 1;\n",
  "/**\n * Routine docblock.\n * @param b the input\n */\nexport const f = (b: number) => b;\n",
  "// export const old = 1;\nexport const a = 1;\n",
  "export const a = 1;\n/* SPDX-License-Identifier: MIT */\n",
  "// Constraint without the exact marker.\nexport const a = 1;\n",
  "/** eslint-disable-next-line no-console -- a docblock is no directive */\nexport const a = 1;\n",
];

const actionable =
  "bloom/no-comments: Code carries no comments: rename, extract a named function or constant, or move the text to a usage string or doc.";

describe("a line, block or JSDoc comment in a governed file fails lint with the actionable message", () => {
  test.each(governed)("%s", async (path) => {
    for (const source of comments) {
      const reported = await messages(path, source);
      expect(reported, source).toHaveLength(1);
      expect(reported[0], source).toContain(actionable);
    }
  });
});

describe("each declared exception passes", () => {
  test.each([
    "// eslint-disable-next-line no-control-regex -- ANSI codes start with ESC.\nexport const ansi = /\\u001b/;\n",
    "/* eslint-disable no-console -- a CLI prints. */\nconsole.log(1);\n/* eslint-enable no-console */\n",
    "console.log(1); // eslint-disable-line no-console -- a CLI prints.\n",
    "// @ts-expect-error the fixture is deliberately mistyped\nexport const n: number = 'x';\n",
    "/* SPDX-License-Identifier: MIT */\nexport const a = 1;\n",
    "/*!\n * Copyright 2026 Example Authors. Licensed under MIT.\n */\nexport const a = 1;\n",
    "/** @license MIT */\nexport const a = 1;\n",
    "// CONSTRAINT: iOS Safari evicts this store after 7 days without a visit.\nexport const a = 1;\n",
  ])("%s", async (source) => {
    expect(await messages("scripts/lib/runner.ts", source)).toEqual([]);
  });
});

describe("a directive without a reason fails", () => {
  test.each([
    "// eslint-disable-next-line no-control-regex\nexport const ansi = /\\u001b/;\n",
    "/* eslint-disable no-console */\nconsole.log(1);\n",
    "console.log(1); // eslint-disable-line no-console\n",
    "// @ts-expect-error\nexport const n: number = 'x';\n",
  ])("%s", async (source) => {
    expect(await messages("scripts/lib/runner.ts", source)).toContainEqual(
      expect.stringContaining(
        "bloom/no-comments: Give this directive its reason",
      ),
    );
  });
});

describe("a next-line directive cannot disable the rule or every rule", () => {
  test.each([
    "// eslint-disable-next-line bloom/no-comments -- just this once\n// narration\nexport const a = 1;\n",
    "// eslint-disable-next-line no-console, bloom/no-comments -- both\n// narration\nexport const a = 1;\n",
    "// eslint-disable-next-line -- every rule\n// narration\nexport const a = 1;\n",
  ])("%s", async (source) => {
    expect(await messages("scripts/lib/runner.ts", source)).toContainEqual(
      expect.stringContaining("bloom/no-comments: Name the rules"),
    );
  });
});
