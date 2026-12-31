import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { usage as accountsSql } from "./accounts-sql.ts";
import { usage as artifactCheck } from "./artifact-check.ts";
import { usage as browserMedian } from "./browser-median.ts";
import { usage as browserTimes } from "./browser-times.ts";
import { usage as bundleCheck } from "./bundle-check.ts";
import { usage as checkQuick } from "./check-quick.ts";
import { usage as ciFailure } from "./ci-failure.ts";
import { usage as closeoutPr } from "./closeout-pr.ts";
import { usage as commitCheck } from "./commit-check.ts";
import { usage as deployGuard } from "./deploy-guard.ts";
import { usage as designHandoff } from "./design-handoff.ts";
import { usage as evidencePost } from "./evidence-post.ts";
import { usage as issueContext } from "./issue-context.ts";
import { usage as issueCreate } from "./issue-create.ts";
import { usage as issueEdit } from "./issue-edit.ts";
import { usage as issueFinish } from "./issue-finish.ts";
import { usage as issueSplit } from "./issue-split.ts";
import { usage as issueStart } from "./issue-start.ts";
import { usage as issueStatus } from "./issue-status.ts";
import { usage as linksCheck } from "./links-check.ts";
import { usage as lintChanged } from "./lint-changed.ts";
import { usage as mergeCheck } from "./merge-check.ts";
import { usage as outboundCheck } from "./outbound-check.ts";
import { usage as prContext } from "./pr-context.ts";
import { usage as prEvidenceHead } from "./pr-evidence-head.ts";
import { usage as prEvidence } from "./pr-evidence.ts";
import { usage as prRebase } from "./pr-rebase.ts";
import { usage as prWait } from "./pr-wait.ts";
import { usage as testBrowser } from "./test-browser.ts";
import { usage as testQueue } from "./test-queue.ts";
import { usage as testRelated } from "./test-related.ts";
import { usage as ticketLint } from "./ticket-lint.ts";
import { usage as typesCheck } from "./types-check.ts";
import { usage as verifyMarkdown } from "./verify-markdown.ts";
import { usage as verifyMode } from "./verify-mode.ts";
import { usage as verifySeeds } from "./verify-seeds.ts";
import { usage as verifyTree } from "./verify-tree.ts";
import { usage as verify } from "./verify.ts";
import { usage as worktree } from "./worktree.ts";

const recipes = {
  "pnpm --silent accounts:sql": accountsSql,
  "pnpm artifact:check": artifactCheck,
  "pnpm test:browser": testBrowser,
  "pnpm test:browser:median": browserMedian,
  "pnpm test:browser:times": browserTimes,
  "pnpm bundle:check": bundleCheck,
  "pnpm check:quick": checkQuick,
  "pnpm closeout:pr": closeoutPr,
  "pnpm commit:check": commitCheck,
  "pnpm deploy:guard": deployGuard,
  "pnpm design:handoff": designHandoff,
  "pnpm evidence:post": evidencePost,
  "pnpm -s issue:context": issueContext,
  "pnpm issue:create": issueCreate,
  "pnpm issue:edit": issueEdit,
  "pnpm issue:finish": issueFinish,
  "pnpm issue:split": issueSplit,
  "pnpm issue:start": issueStart,
  "pnpm issue:status": issueStatus,
  "pnpm links:check": linksCheck,
  "pnpm lint:changed": lintChanged,
  "pnpm merge:check": mergeCheck,
  "pnpm outbound:check": outboundCheck,
  "pnpm pr:context": prContext,
  "pnpm pr:evidence-head": prEvidenceHead,
  "pnpm pr:evidence": prEvidence,
  "pnpm pr:rebase": prRebase,
  "pnpm pr:wait": prWait,
  "pnpm ci:failure": ciFailure,
  "node scripts/test-queue.ts": testQueue,
  "pnpm test:related": testRelated,
  "pnpm ticket:lint": ticketLint,
  "pnpm types:check": typesCheck,
  "pnpm verify:markdown": verifyMarkdown,
  "pnpm verify:mode": verifyMode,
  "pnpm verify:seeds": verifySeeds,
  "node scripts/verify-tree.ts": verifyTree,
  "pnpm verify": verify,
  "pnpm worktree": worktree,
};

test.each(Object.entries(recipes))("%s has a usage text", (name, usage) => {
  expect(usage.startsWith(`Usage: ${name}`)).toBe(true);
});

test.each(["design-check", "frames-check", "frames-outline", "lab-check"])(
  "browser-tests/%s.ts prints its usage with --help (spawns node)",
  (name) => {
    const stdout = execFileSync(
      process.execPath,
      [
        fileURLToPath(
          new URL(`../apps/web/browser-tests/${name}.ts`, import.meta.url),
        ),
        "--help",
      ],
      { encoding: "utf8", env: { PATH: "" } },
    );

    expect(stdout.startsWith(`Usage: pnpm ${name.replace("-", ":")} `)).toBe(
      true,
    );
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
