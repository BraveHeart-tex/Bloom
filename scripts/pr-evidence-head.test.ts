import { expect, test } from "vitest";
import { refreshEvidenceHead } from "./pr-evidence-head.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const old = "b".repeat(40);
const pushed = "c".repeat(40);
const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";

function view(body: string, state = "OPEN") {
  return JSON.stringify({ body, headRefOid: pushed, state, url });
}

test("rewrites only the Head commit line inside ## Evidence to the PR's head", () => {
  const body = [
    "Complete Bloom issue: #73",
    "",
    "## Context",
    `Head commit: ${old}`,
    "",
    "## Evidence\r",
    `Head commit: ${old}\r`,
    "- Acceptance: https://github.com/BraveHeart-tex/Bloom/issues/73#issuecomment-1",
    "",
  ].join("\n");
  const { runner, calls } = fakeRunner([
    ["gh pr view 7 --json body,headRefOid,state,url", view(body)],
    [`gh pr edit ${url} --body-file -`, ""],
  ]);

  const outcome = refreshEvidenceHead("7", runner);

  expect(outcome).toEqual({
    status: 0,
    stdout: `${url}: Head commit set to ${pushed}.`,
  });
  expect(calls.at(-1)?.input).toBe(
    body.replace(`Head commit: ${old}\r`, `Head commit: ${pushed}\r`),
  );
});

test("--head writes the given commit while GitHub still reports the old head", () => {
  const next = "d".repeat(40);
  const body = `## Evidence\n\nHead commit: ${pushed}\n`;
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", view(body)],
    [`gh pr edit ${url} --body-file -`, ""],
  ]);

  expect(refreshEvidenceHead("7", runner, next)).toEqual({
    status: 0,
    stdout: `${url}: Head commit set to ${next}.`,
  });
  expect(calls.at(-1)?.input).toBe(body.replace(pushed, next));
});

test("refuses a --head that is not a full commit SHA", () => {
  const { runner, calls } = fakeRunner([]);

  expect(refreshEvidenceHead("7", runner, "ddddddd")).toEqual({
    status: 1,
    stderr: "--head needs a full 40-character commit SHA, not ddddddd.",
  });
  expect(calls).toHaveLength(0);
});

test("leaves a current Head commit untouched", () => {
  const body = `## Evidence\n\nHead commit: ${pushed}\n`;
  const { runner, calls } = fakeRunner([["gh pr view 7", view(body)]]);

  expect(refreshEvidenceHead("7", runner)).toEqual({
    status: 0,
    stdout: `${url}: Head commit already ${pushed}.`,
  });
  expect(calls).toHaveLength(1);
});

test("refuses a closed PR", () => {
  const { runner, calls } = fakeRunner([
    ["gh pr view 7", view(`## Evidence\n\nHead commit: ${old}\n`, "CLOSED")],
  ]);

  expect(refreshEvidenceHead("7", runner)).toEqual({
    status: 1,
    stderr: `Pull request is not open: ${url}`,
  });
  expect(calls).toHaveLength(1);
});

test("refuses an Evidence section without exactly one Head commit line", () => {
  const body = `## Evidence\n\nHead commit: ${old}\nHead commit: ${old}\n`;
  const { runner } = fakeRunner([["gh pr view 7", view(body)]]);

  expect(refreshEvidenceHead("7", runner)).toEqual({
    status: 1,
    stderr: `${url}: expected one Head commit: line in ## Evidence, found 2.`,
  });
});
