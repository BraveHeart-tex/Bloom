import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const recipes = {
  "issue-start.ts": "pnpm issue:start",
  "issue-finish.ts": "pnpm issue:finish",
  "issue-create.ts": "pnpm issue:create",
  "issue-edit.ts": "pnpm issue:edit",
  "issue-split.ts": "pnpm issue:split",
  "issue-status.ts": "pnpm issue:status",
  "ticket-lint.ts": "pnpm ticket:lint",
  "lint-changed.ts": "pnpm lint:changed",
  "test-related.ts": "pnpm test:related",
  "pr-evidence.ts": "pnpm pr:evidence",
  "pr-evidence-head.ts": "pnpm pr:evidence-head",
  "pr-rebase.ts": "pnpm pr:rebase",
  "pr-wait.ts": "pnpm pr:wait",
  "merge-check.ts": "pnpm merge:check",
  "closeout-pr.ts": "pnpm closeout:pr",
  "evidence-post.ts": "pnpm evidence:post",
  "verify.ts": "pnpm verify",
  "verify-markdown.ts": "pnpm verify:markdown",
  "verify-seeds.ts": "pnpm verify:seeds",
  "verify-mode.ts": "pnpm verify:mode",
  "deploy-guard.ts": "pnpm deploy:guard",
  "commit-check.ts": "pnpm commit:check",
  "browser-median.ts": "pnpm test:browser:median",
  "bundle-check.ts": "pnpm bundle:check",
  "artifact-check.ts": "pnpm artifact:check",
  "outbound-check.ts": "pnpm outbound:check",
  "links-check.ts": "pnpm links:check",
  "types-check.ts": "pnpm types:check",
  "worktree.ts": "pnpm worktree",
  "../apps/web/browser-tests/design-check.ts": "pnpm design:check",
  "verify-tree.ts": "node scripts/verify-tree.ts",
};

test.concurrent.each(Object.entries(recipes))(
  "%s prints its usage with --help (spawns node)",
  async (file, name) => {
    const script = fileURLToPath(new URL(file, import.meta.url));
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [script, "--help"],
      { env: { PATH: "" } },
    );

    expect(stdout.startsWith(`Usage: ${name}`)).toBe(true);
  },
);

test("pnpm verify has no hook that runs around its --help", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { scripts: Record<string, string> };

  expect(scripts.verify).toBe("node scripts/verify.ts");
  expect(scripts).not.toHaveProperty("preverify");
  expect(scripts).not.toHaveProperty("postverify");
});
